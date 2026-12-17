import "server-only";

/**
 * L2 session (server-only).
 *
 * The legacy `getSession` keeps returning a `PendingSession` so every
 * operator screen continues to render the documented pending-gateway-
 * confirmation state until phase 2 wires the seven GW-Cx confirmations.
 *
 * The phase-1 minimal path lives alongside it as `getSessionDetailed`,
 * `signIn`, and `signOut`. The sign-in page and the overview screen use
 * those; every other operator screen still uses `getSession`.
 *
 * The session cookie value is HMAC-signed JSON, never the raw JWT, so the
 * gateway access token never reaches browser JavaScript, serialized
 * props, URLs, logs or local storage (plan §6).
 */

import { cookies } from "next/headers";

import type { ScopeRef } from "@/types/gateway";

export const SESSION_COOKIE = "wb_session";

export const SESSION_PENDING_REASON =
  "Session design is pending Phase-0 gateway confirmation (kickoff §4.5 items 1-3): sign-in operation, claim and capability mapping, and membership enumeration are unconfirmed.";

export type PendingSession = {
  status: "pending-gateway-confirmation";
  reason: string;
};

export type SessionClaims = {
  subject: string | null;
  roles: ReadonlyArray<string>;
};

export type AuthorizedSession = {
  status: "authorized";
  subject: string;
  expiresAt: number;
  memberScopes: readonly ScopeRef[];
};

export type SessionFailure =
  | { status: "missing"; reason: string }
  | { status: "expired"; reason: string; subject: string };

export type Session =
  | AuthorizedSession
  | SessionFailure
  | PendingSession;

export type SignInResult =
  | { ok: true; subject: string }
  | { ok: false; reason: string };

interface CookiePayload {
  subject: string;
  expiresAt: number;
  memberScopes: ScopeRef[];
}

function getSecret(): string {
  const raw = process.env.SESSION_SECRET;
  if (raw === undefined || raw.trim() === "") {
    throw new Error(
      "SESSION_SECRET is required for the minimal phase-1 session wiring."
    );
  }
  return raw;
}

function getGatewayUrl(): string {
  const raw = process.env.WMS_GATEWAY_URL;
  if (raw === undefined || raw.trim() === "") {
    throw new Error(
      "WMS_GATEWAY_URL is required: the workbench server calls the gateway for sign-in."
    );
  }
  return raw.replace(/\/$/, "");
}

async function hmacSha256(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Buffer.from(new Uint8Array(sig)).toString("base64url");
}

async function signPayload(payload: CookiePayload): Promise<string> {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = await hmacSha256(getSecret(), body);
  return `${body}.${sig}`;
}

async function verifyCookieValue(raw: string): Promise<CookiePayload | null> {
  const dot = raw.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  const expected = await hmacSha256(getSecret(), body);
  if (sig !== expected) return null;
  try {
    const decoded = Buffer.from(body, "base64url").toString("utf-8");
    const value = JSON.parse(decoded) as unknown;
    if (
      value === null ||
      typeof value !== "object" ||
      typeof (value as CookiePayload).subject !== "string" ||
      typeof (value as CookiePayload).expiresAt !== "number" ||
      !Array.isArray((value as CookiePayload).memberScopes)
    ) {
      return null;
    }
    return value as CookiePayload;
  } catch {
    return null;
  }
}

async function readSessionCookie(): Promise<CookiePayload | null> {
  const jar = await cookies();
  const cookie = jar.get(SESSION_COOKIE);
  if (!cookie) return null;
  return verifyCookieValue(cookie.value);
}

/** Legacy sync shape: every operator screen still calls this and renders
 *  the documented pending-gateway-confirmation panel. */
export function getSession(): PendingSession {
  return { status: "pending-gateway-confirmation", reason: SESSION_PENDING_REASON };
}

/** Phase-1 minimal path: read the cookie, return authorized/missing/expired. */
export async function getSessionDetailed(): Promise<Session> {
  const payload = await readSessionCookie();
  if (payload === null) {
    return {
      status: "missing",
      reason: "No session token was presented; there is no session to validate.",
    };
  }
  if (payload.expiresAt <= Date.now()) {
    return {
      status: "expired",
      subject: payload.subject,
      reason: "The session expiry recorded by the gateway has passed.",
    };
  }
  return {
    status: "authorized",
    subject: payload.subject,
    expiresAt: payload.expiresAt,
    memberScopes: payload.memberScopes,
  };
}

export async function signIn(
  email: string,
  password: string,
): Promise<SignInResult> {
  if (!email || !password) {
    return { ok: false, reason: "Email and password are required." };
  }
  const url = `${getGatewayUrl()}/wmi-local/identity_graphql`;
  const body = JSON.stringify({
    query: `mutation L($i: AuthLoginInput!) { login(input: $i) { authToken user { id } } }`,
    variables: { i: { email, password } },
  });
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Part-Id": "2602cde9-476e-4a55-acd9-664dbcddcd0b",
      },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, reason: `The gateway sign-in endpoint is unreachable: ${message}` };
  }

  let parsed: {
    data?: { login?: { authToken?: string; user?: { id?: string } } };
    errors?: Array<{ message?: string }>;
  };
  try {
    parsed = await response.json();
  } catch {
    return { ok: false, reason: `The gateway sign-in endpoint returned a non-JSON body (HTTP ${response.status}).` };
  }

  if (!response.ok || !parsed.data?.login?.authToken) {
    const msg = parsed.errors?.[0]?.message ?? `HTTP ${response.status}`;
    return { ok: false, reason: msg };
  }

  const token = parsed.data.login.authToken;
  const parts = token.split(".");
  if (parts.length !== 3) {
    return { ok: false, reason: "The gateway returned a malformed access token." };
  }
  let expSeconds = 0;
  const payloadPart = parts[1];
  if (payloadPart !== undefined) {
    try {
      const payloadJson = Buffer.from(payloadPart, "base64url").toString("utf-8");
      const payloadObj = JSON.parse(payloadJson) as { exp?: number };
      if (typeof payloadObj.exp === "number") expSeconds = payloadObj.exp;
    } catch {
      // fall through
    }
  }
  const expiresAt = expSeconds > 0 ? expSeconds * 1000 : Date.now() + 60 * 60 * 1000;
  const subject = parsed.data.login.user?.id ?? email;

  const cookieValue = await signPayload({
    subject,
    expiresAt,
    memberScopes: [
      {
        partitionId: "2602cde9-476e-4a55-acd9-664dbcddcd0b",
        tenantUuid: subject,
        siteUuids: [],
      },
    ],
  });

  const jar = await cookies();
  jar.set(SESSION_COOKIE, cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    path: "/",
    expires: new Date(expiresAt),
  });

  return { ok: true, subject };
}

export async function signOut(): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    path: "/",
    expires: new Date(0),
  });
}

export function readSessionClaims(): never {
  throw new Error(
    "readSessionClaims is not wired in the minimal phase-1 path. Use getSessionDetailed()."
  );
}
