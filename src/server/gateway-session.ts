import "server-only";

/**
 * L2, server-only — session validation against the configurable gateway
 * (plan §6; W-00; kickoff §4.5 items 1-4).
 *
 * `WMS_GATEWAY_URL` is the activation switch. Unset, every call stays
 * pending and nothing is fetched (the workbench's current state). Set by the
 * owner, each call makes one server-side `GET <WMS_GATEWAY_URL>/me` and
 * presents the session token as a Bearer credential. The token is opaque:
 * it is never decoded, never logged and never part of a result.
 *
 * Owner-dependent and unconfirmed (kickoff §4.5): the identity endpoint path
 * and response shape (item 1), the capability mapping (item 2: capabilities
 * are not read here), the membership shape (item 3) and the cookie policy
 * (item 4). The reading below is the workbench's own until the owner
 * confirms the wire contract; a confirmed contract changes this module only.
 *
 * Response reading:
 *  - fetch failure, non-JSON body, unexpected status or malformed identity
 *    → `transport-down`;
 *  - 401 → `missing`; 401 with `expired: true` → `expired`;
 *  - 403 → `csrf-failed` (the gateway refused the session's CSRF/origin
 *    binding);
 *  - 2xx whose `expiresAt` (epoch milliseconds) is past → `expired`;
 *  - 2xx with a subject and no member scope → `unscoped`;
 *  - otherwise `valid` with the subject, expiry and member scopes.
 *
 * The cookie model is recorded, not applied: no code writes a cookie until
 * the owner confirms sign-in/session operations and cookie policy.
 */

import type { ScopeRef } from "@/types/gateway";

export const GATEWAY_IDENTITY_PATH = "/me";

export const SESSION_GATEWAY_UNSET_REASON =
  "WMS_GATEWAY_URL is unset: the session gateway is not configured, so session validation stays pending (kickoff §4.5 items 1-4) and no request leaves the server.";

/**
 * The recorded session cookie model (plan §6; kickoff §4.1 opaque server-held
 * option, §4.5 item 4 cookie policy). NO-OP without the owner: nothing
 * applies it yet. The cookie is host-only (no `domain` attribute), so its
 * domain is the operator origin the console is served from, and its path is
 * the whole origin.
 */
export const SESSION_COOKIE_MODEL = {
  name: "wb_session",
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
} as const;

export type ValidatedSession = {
  status: "valid";
  subject: string;
  /** Epoch milliseconds; the session is expired once `Date.now()` passes it. */
  expiresAt: number;
  memberScopes: readonly ScopeRef[];
};

/** Every way session validation can fail; each carries operator-facing wording. */
export type SessionFailureKind =
  | { status: "missing"; reason: string }
  | { status: "expired"; reason: string; subject: string | null }
  | { status: "unscoped"; reason: string; subject: string }
  | { status: "csrf-failed"; reason: string }
  | { status: "transport-down"; reason: string };

export type SessionValidation =
  | ValidatedSession
  | SessionFailureKind
  | { status: "pending-gateway-confirmation"; reason: string };

const GATEWAY_TIMEOUT_MS = 15_000;

function gatewayOrigin(): string | null {
  const raw = process.env.WMS_GATEWAY_URL;
  if (raw === undefined || raw.trim() === "") return null;
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error("WMS_GATEWAY_URL must be an absolute http(s) origin.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("WMS_GATEWAY_URL must be an http(s) origin.");
  }
  return url.origin;
}

function transportFailureReason(error: unknown): string {
  if (error instanceof Error && error.message !== "") {
    return `The gateway identity read did not complete: ${error.message}`;
  }
  return "The gateway identity read did not complete.";
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function recordOf(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function parseScopeRefs(value: unknown): ScopeRef[] | null {
  if (!Array.isArray(value)) return null;
  const scopes: ScopeRef[] = [];
  for (const entry of value) {
    const record = recordOf(entry);
    if (
      record === null ||
      typeof record.partitionId !== "string" ||
      typeof record.tenantUuid !== "string" ||
      !Array.isArray(record.siteUuids) ||
      !record.siteUuids.every((site) => typeof site === "string")
    ) {
      return null;
    }
    scopes.push({
      partitionId: record.partitionId,
      tenantUuid: record.tenantUuid,
      siteUuids: record.siteUuids as string[],
    });
  }
  return scopes;
}

function parseIdentity(
  body: unknown,
): { subject: string; expiresAt: number; memberScopes: ScopeRef[] } | null {
  const record = recordOf(body);
  if (record === null) return null;
  const memberScopes = parseScopeRefs(record.memberScopes);
  if (
    typeof record.subject !== "string" ||
    record.subject === "" ||
    typeof record.expiresAt !== "number" ||
    !Number.isFinite(record.expiresAt) ||
    memberScopes === null
  ) {
    return null;
  }
  return { subject: record.subject, expiresAt: record.expiresAt, memberScopes };
}

/**
 * Validates an opaque session token against the gateway. The result is
 * either a validated session, one of the {@link SessionFailureKind} failures,
 * or the pending outcome while `WMS_GATEWAY_URL` is unset.
 */
export async function validateSession(token: string): Promise<SessionValidation> {
  const origin = gatewayOrigin();
  if (origin === null) {
    return { status: "pending-gateway-confirmation", reason: SESSION_GATEWAY_UNSET_REASON };
  }
  if (token === "") {
    return {
      status: "missing",
      reason: "No session token was presented; there is no session to validate.",
    };
  }

  let response: Response;
  try {
    response = await fetch(`${origin}${GATEWAY_IDENTITY_PATH}`, {
      headers: { authorization: `Bearer ${token}`, accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS),
    });
  } catch (error) {
    return { status: "transport-down", reason: transportFailureReason(error) };
  }

  if (response.status === 401) {
    const body = recordOf(await readJson(response));
    if (body !== null && body.expired === true) {
      return {
        status: "expired",
        subject: null,
        reason: "The gateway reports this session as expired.",
      };
    }
    return {
      status: "missing",
      reason: "The gateway does not recognize this session token; it is unknown, revoked or signed out.",
    };
  }
  if (response.status === 403) {
    return {
      status: "csrf-failed",
      reason: "The gateway refused this session's CSRF/origin binding (HTTP 403).",
    };
  }
  if (!response.ok) {
    return {
      status: "transport-down",
      reason: `The gateway identity endpoint answered HTTP ${response.status}, which is not a session verdict.`,
    };
  }

  const identity = parseIdentity(await readJson(response));
  if (identity === null) {
    return {
      status: "transport-down",
      reason: "The gateway identity endpoint returned a body that is not a session identity.",
    };
  }
  if (identity.expiresAt <= Date.now()) {
    return {
      status: "expired",
      subject: identity.subject,
      reason: "The session expiry recorded by the gateway has passed.",
    };
  }
  if (identity.memberScopes.length === 0) {
    return {
      status: "unscoped",
      subject: identity.subject,
      reason: `The gateway identifies ${identity.subject} but lists no partition membership, so there is no scope to act in.`,
    };
  }
  return {
    status: "valid",
    subject: identity.subject,
    expiresAt: identity.expiresAt,
    memberScopes: identity.memberScopes,
  };
}
