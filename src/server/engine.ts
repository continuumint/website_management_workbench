import "server-only";

import { createTenantMutation } from "@/gql/documents";
import type { IdentityResponse, IdentityTransport } from "@/server/identity";

const CALL_TIMEOUT_MS = 15_000;

export type EngineTenant = {
  partitionKey: string | null;
  tenantUuid: string | null;
  tenantName: string | null;
  status: string | null;
};

/**
 * `engine`: the engine answered with its structured payload error (the
 * caller may not create tenants, the partition is refused, ...). `rejected`:
 * a GraphQL error or a refused HTTP status. `unreachable`: no answer.
 */
export type EngineTenantResult =
  | { ok: true; tenant: EngineTenant; replayed: boolean }
  | { ok: false; failure: "unreachable" | "rejected" | "engine"; message: string | null };

type JsonObject = Record<string, unknown>;

export function engineUrl(): string {
  const raw = process.env.WMS_ENGINE_URL;
  if (raw === undefined || raw.trim() === "") {
    throw new Error("WMS_ENGINE_URL must hold the engine's GraphQL route.");
  }
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    throw new Error("WMS_ENGINE_URL must be an absolute http(s) URL.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("WMS_ENGINE_URL must be an absolute http(s) URL.");
  }
  return raw.trim();
}

const fetchTransport: IdentityTransport = async ({ url, headers, body }) => {
  const response = await fetch(url, {
    method: "POST",
    headers,
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
  });
  let parsed: unknown = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }
  return { status: response.status, body: parsed };
};

function recordOf(value: unknown): JsonObject | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

/**
 * Provisions the tenant of one gateway partition on the engine. `partId` is
 * the partition the new tenant lives in: the engine derives the tenant from
 * it and replays a tenant it already holds for that partition.
 */
export async function createTenant(
  partId: string,
  tenantName: string,
  hmacSecretRef: string,
  accessToken: string,
  transport: IdentityTransport = fetchTransport,
): Promise<EngineTenantResult> {
  let response: IdentityResponse | null;
  try {
    response = await transport({
      url: engineUrl(),
      headers: {
        "content-type": "application/json",
        "Part-Id": partId,
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        query: createTenantMutation.document,
        variables: { tenantName, hmacSecretRef, status: null },
      }),
    });
  } catch {
    response = null;
  }
  if (response === null) return { ok: false, failure: "unreachable", message: null };
  const body = recordOf(response.body);
  if (Array.isArray(body?.errors) && body.errors.length > 0) {
    return { ok: false, failure: "rejected", message: text(recordOf(body.errors[0])?.message) };
  }
  if (response.status >= 500) return { ok: false, failure: "unreachable", message: null };
  if (response.status < 200 || response.status >= 300) {
    return { ok: false, failure: "rejected", message: text(body?.detail) };
  }
  const payload = recordOf(recordOf(body?.data)?.createTenant);
  if (payload === null) return { ok: false, failure: "rejected", message: null };
  const error = recordOf(payload.error);
  if (error !== null && error !== undefined) {
    return { ok: false, failure: "engine", message: text(error.message) };
  }
  const tenant = recordOf(payload.tenant);
  if (tenant === null) return { ok: false, failure: "rejected", message: null };
  return {
    ok: true,
    tenant: {
      partitionKey: text(tenant.partitionKey),
      tenantUuid: text(tenant.tenantUuid),
      tenantName: text(tenant.tenantName),
      status: text(tenant.status),
    },
    replayed: payload.replayed === true,
  };
}
