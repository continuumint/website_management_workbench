import "server-only";

import { randomUUID } from "node:crypto";

const CALL_TIMEOUT_MS = 15_000;

const LOGIN_DOCUMENT = `mutation L($i: AuthLoginInput!) { login(input: $i) { authToken refreshToken expiresIn user { id username email } requiresMfa mfaSessionToken mfaType mfaFactors { id type enabled } } }`;
const MFA_DOCUMENT = `mutation M($i: AuthMfaInput!) { loginWithMfa(input: $i) { authToken refreshToken expiresIn user { id username email } } }`;
const REFRESH_DOCUMENT = `mutation R($i: AuthRefreshInput!) { refreshToken(input: $i) { authToken refreshToken expiresIn user { id username email } } }`;
const LOGOUT_DOCUMENT = `mutation O($k: ID!) { logout(idempotencyKey: $k) }`;
const ME_DOCUMENT = `query Me { me { id username email } }`;
const TENANTS_DOCUMENT = `query T($limit: Int, $offset: Int) { activeTenants(limit: $limit, offset: $offset) { items { id tenantName isPrimary } total limit offset } }`;

export type Account = { id: string; username: string; email: string | null };
export type TokenPair = {
  accessToken: string;
  refreshToken: string;
  /** Lifetime of the access token in seconds. */
  expiresIn: number;
  account: Account;
};
export type MfaFactor = { id: string; type: string; enabled: boolean };
export type Tenant = { id: string; name: string; isPrimary: boolean };
export type TenantPage = { items: readonly Tenant[]; total: number };

/**
 * `unreachable`: the identity route gave no answer (transport failure or a
 * server error). `rejected`: it answered and granted nothing.
 */
export type IdentityFailure = "unreachable" | "rejected";
export type IdentityResult<T> = { ok: true; value: T } | { ok: false; failure: IdentityFailure };

export type LoginResult =
  | { kind: "session"; pair: TokenPair }
  | { kind: "mfa"; mfaSessionToken: string; factors: readonly MfaFactor[] };

export type IdentityRequest = { url: string; headers: Readonly<Record<string, string>>; body: string };
export type IdentityResponse = { status: number; body: unknown };
export type IdentityTransport = (request: IdentityRequest) => Promise<IdentityResponse>;

type JsonObject = Record<string, unknown>;
type IdentityCall = {
  document: string;
  variables: JsonObject;
  accessToken?: string;
  partId: string | null;
};

const REJECTED = { ok: false, failure: "rejected" } as const;
const UNREACHABLE = { ok: false, failure: "unreachable" } as const;

function identityUrl(): string {
  const raw = process.env.WMS_IDENTITY_URL;
  if (raw === undefined || raw.trim() === "") {
    throw new Error("WMS_IDENTITY_URL must hold the identity project's GraphQL route.");
  }
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    throw new Error("WMS_IDENTITY_URL must be an absolute http(s) URL.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("WMS_IDENTITY_URL must be an absolute http(s) URL.");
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

async function send(
  call: IdentityCall,
  transport: IdentityTransport,
): Promise<IdentityResponse | null> {
  const url = identityUrl();
  const headers: Record<string, string> = { "content-type": "application/json" };
  // A token call made before a tenant is chosen sends no Part-Id: the identity
  // authorizer then uses the account's own membership, where any other id
  // would be refused.
  if (call.partId !== null) headers["Part-Id"] = call.partId;
  if (call.accessToken !== undefined) headers.Authorization = `Bearer ${call.accessToken}`;
  try {
    return await transport({
      url,
      headers,
      body: JSON.stringify({ query: call.document, variables: call.variables }),
    });
  } catch {
    return null;
  }
}

function recordOf(value: unknown): JsonObject | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

function settle<T>(
  response: IdentityResponse | null,
  read: (data: JsonObject) => T | null,
): IdentityResult<T> {
  if (response === null) return UNREACHABLE;
  const body = recordOf(response.body);
  const errors = body === null ? undefined : body.errors;
  if (Array.isArray(errors) && errors.length > 0) return REJECTED;
  if (response.status >= 500) return UNREACHABLE;
  if (response.status < 200 || response.status >= 300) return REJECTED;
  const data = body === null ? null : recordOf(body.data);
  const value = data === null ? null : read(data);
  return value === null ? REJECTED : { ok: true, value };
}

function parseAccount(value: unknown): Account | null {
  const record = recordOf(value);
  const id = record === null ? null : text(record.id);
  const username = record === null ? null : text(record.username);
  if (record === null || id === null || username === null) return null;
  return { id, username, email: typeof record.email === "string" ? record.email : null };
}

function parsePair(value: unknown): TokenPair | null {
  const record = recordOf(value);
  if (record === null) return null;
  const accessToken = text(record.authToken);
  const refreshToken = text(record.refreshToken);
  const account = parseAccount(record.user);
  if (
    accessToken === null ||
    refreshToken === null ||
    typeof record.expiresIn !== "number" ||
    !Number.isFinite(record.expiresIn) ||
    record.expiresIn <= 0 ||
    account === null
  ) {
    return null;
  }
  return {
    accessToken,
    refreshToken,
    expiresIn: record.expiresIn,
    account,
  };
}

function parseFactors(value: unknown): readonly MfaFactor[] | null {
  if (value === null || value === undefined) return [];
  if (!Array.isArray(value)) return null;
  const factors: MfaFactor[] = [];
  for (const entry of value) {
    const record = recordOf(entry);
    const id = record === null ? null : text(record.id);
    const type = record === null ? null : text(record.type);
    if (record === null || id === null || type === null || typeof record.enabled !== "boolean") {
      return null;
    }
    factors.push({ id, type, enabled: record.enabled });
  }
  return factors;
}

function parseTenants(value: unknown): TenantPage | null {
  const record = recordOf(value);
  if (record === null || !Array.isArray(record.items)) return null;
  if (typeof record.total !== "number" || !Number.isFinite(record.total)) return null;
  const items: Tenant[] = [];
  for (const entry of record.items) {
    const item = recordOf(entry);
    const id = item === null ? null : text(item.id);
    const name = item === null ? null : text(item.tenantName);
    if (item === null || id === null || name === null || typeof item.isPrimary !== "boolean") {
      return null;
    }
    items.push({ id, name, isPrimary: item.isPrimary });
  }
  return { items, total: record.total };
}

function readLogin(data: JsonObject): LoginResult | null {
  const record = recordOf(data.login);
  if (record === null) return null;
  if (record.requiresMfa === true) {
    const mfaSessionToken = text(record.mfaSessionToken);
    const factors = parseFactors(record.mfaFactors);
    if (mfaSessionToken === null || factors === null) return null;
    return { kind: "mfa", mfaSessionToken, factors };
  }
  const pair = parsePair(record);
  return pair === null ? null : { kind: "session", pair };
}

export async function login(
  credentials: { email: string; password: string },
  transport: IdentityTransport = fetchTransport,
): Promise<IdentityResult<LoginResult>> {
  const response = await send(
    { document: LOGIN_DOCUMENT, variables: { i: credentials }, partId: randomUUID() },
    transport,
  );
  return settle(response, readLogin);
}

export async function loginWithMfa(
  input: { sessionToken: string; code: string },
  transport: IdentityTransport = fetchTransport,
): Promise<IdentityResult<TokenPair>> {
  const response = await send(
    { document: MFA_DOCUMENT, variables: { i: input }, partId: randomUUID() },
    transport,
  );
  return settle(response, (data) => parsePair(data.loginWithMfa));
}

export async function refreshToken(
  token: string,
  transport: IdentityTransport = fetchTransport,
): Promise<IdentityResult<TokenPair>> {
  const response = await send(
    {
      document: REFRESH_DOCUMENT,
      variables: { i: { refreshToken: token } },
      partId: randomUUID(),
    },
    transport,
  );
  return settle(response, (data) => parsePair(data.refreshToken));
}

export async function logout(
  accessToken: string,
  partId: string | null,
  transport: IdentityTransport = fetchTransport,
): Promise<IdentityResult<true>> {
  const response = await send(
    { document: LOGOUT_DOCUMENT, variables: { k: randomUUID() }, accessToken, partId },
    transport,
  );
  return settle(response, (data) => (data.logout === true ? true : null));
}

export async function me(
  accessToken: string,
  partId: string | null,
  transport: IdentityTransport = fetchTransport,
): Promise<IdentityResult<Account>> {
  const response = await send(
    { document: ME_DOCUMENT, variables: {}, accessToken, partId },
    transport,
  );
  return settle(response, (data) => parseAccount(data.me));
}

export async function activeTenants(
  accessToken: string,
  partId: string | null,
  transport: IdentityTransport = fetchTransport,
): Promise<IdentityResult<TenantPage>> {
  const response = await send(
    { document: TENANTS_DOCUMENT, variables: {}, accessToken, partId },
    transport,
  );
  return settle(response, (data) => parseTenants(data.activeTenants));
}
