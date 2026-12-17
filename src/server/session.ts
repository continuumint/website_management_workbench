import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";

import {
  activeTenants,
  login,
  loginWithMfa,
  logout,
  refreshToken,
  type IdentityFailure,
  type IdentityResult,
  type MfaFactor,
  type TenantPage,
  type TokenPair,
} from "@/server/identity";
import { resumablePath } from "@/lib/return-to";
import { MFA_COOKIE, SESSION_COOKIE } from "@/lib/session-cookie";

const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;
const REFRESH_AHEAD_MS = 60_000;
/** The identity engine keeps the one-time sign-in token for five minutes. */
const MFA_COOKIE_MAX_AGE_SECONDS = 300;
const COOKIE_ATTRIBUTES = { httpOnly: true, sameSite: "lax", path: "/" } as const;

export const SESSION_PENDING_REASON =
  "WMS_IDENTITY_URL and WMS_ENGINE_URL are not both set, so sign-in is not configured and no identity request is sent.";

export const SIGN_IN_MESSAGES: Record<IdentityFailure, string> = {
  rejected: "Email or password was not accepted.",
  unreachable: "The identity service did not answer, so the password was not checked and sign-in did not complete.",
};

export const MFA_MESSAGES: Record<IdentityFailure, string> = {
  rejected: "The code was not accepted.",
  unreachable: "The identity service did not answer, so the code was not checked.",
};

export const ENGINE_READS_DISCONNECTED_REASON =
  "The session is signed in, but the engine reads of this screen are not connected yet, so nothing is requested from the engine.";

export const NO_SESSION_REASON =
  "No signed-in session reached this screen. The console sends the visitor to sign in.";

export type Session =
  | { status: "pending"; reason: string }
  | { status: "missing" }
  | { status: "expired" }
  | {
      status: "signed-in";
      subject: string;
      username: string;
      email: string | null;
      /** Epoch milliseconds; the access token is expired once `Date.now()` passes it. */
      expiresAt: number;
      /** The tenant chosen on /scope; null until the account has chosen one. */
      tenant: string | null;
    };

export type EstablishedSession = { ok: true; mfa: false; tenant: string | null };
export type SignInOutcome =
  | { ok: true; mfa: true }
  | EstablishedSession
  | { ok: false; failure: IdentityFailure };
export type MfaOutcome = EstablishedSession | { ok: false; failure: IdentityFailure };

type SessionPayload = {
  subject: string;
  username: string;
  email: string | null;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  tenant: string | null;
};

type MfaPayload = { mfaSessionToken: string; factors: readonly MfaFactor[] };

export function sessionKey(): Buffer {
  const key = Buffer.from(process.env.WMS_SESSION_KEY ?? "", "base64");
  if (key.length !== KEY_LENGTH) {
    throw new Error("WMS_SESSION_KEY must hold the base64 of 32 random bytes.");
  }
  return key;
}

/** Seals `plaintext` as `iv | tag | ciphertext` in base64url, bound to `context`. */
export function sealValue(key: Buffer, plaintext: string, context: string): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(context, "utf8"));
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString("base64url");
}

export function openValue(key: Buffer, sealed: string, context: string): string | null {
  const raw = Buffer.from(sealed, "base64url");
  if (raw.length < IV_LENGTH + TAG_LENGTH) return null;
  const iv = raw.subarray(0, IV_LENGTH);
  const tag = raw.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
  const ciphertext = raw.subarray(IV_LENGTH + TAG_LENGTH);
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAAD(Buffer.from(context, "utf8"));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

async function requestIsSecure(): Promise<boolean> {
  const forwarded = (await headers()).get("x-forwarded-proto");
  const protocol = forwarded?.split(",")[0]?.trim();
  return protocol === "https";
}

async function writeSealedCookie(name: string, payload: object, maxAge?: number): Promise<void> {
  const jar = await cookies();
  const sealed = sealValue(sessionKey(), JSON.stringify(payload), name);
  const attributes = { ...COOKIE_ATTRIBUTES, secure: await requestIsSecure() };
  // Without maxAge the cookie lives for the browser session only; the identity
  // engine's own session decides how long the refresh token is accepted.
  jar.set(name, sealed, maxAge === undefined ? attributes : { ...attributes, maxAge });
}

async function clearCookie(name: string): Promise<void> {
  const jar = await cookies();
  jar.set(name, "", { ...COOKIE_ATTRIBUTES, secure: await requestIsSecure(), expires: new Date(0) });
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value !== "";
}

function parseJson(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function parseSessionPayload(json: string): SessionPayload | null {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return null;
  }
  const payload = parseJson(value);
  if (
    payload === null ||
    !isText(payload.subject) ||
    !isText(payload.username) ||
    !isText(payload.accessToken) ||
    !isText(payload.refreshToken) ||
    typeof payload.expiresAt !== "number" ||
    !Number.isFinite(payload.expiresAt) ||
    (payload.tenant !== null && !isText(payload.tenant))
  ) {
    return null;
  }
  return {
    subject: payload.subject,
    username: payload.username,
    email: typeof payload.email === "string" ? payload.email : null,
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken,
    expiresAt: payload.expiresAt,
    tenant: payload.tenant,
  };
}

async function readSessionPayload(): Promise<SessionPayload | null> {
  const raw = (await cookies()).get(SESSION_COOKIE)?.value;
  if (raw === undefined) return null;
  const opened = openValue(sessionKey(), raw, SESSION_COOKIE);
  return opened === null ? null : parseSessionPayload(opened);
}

function parseMfaPayload(json: string): MfaPayload | null {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return null;
  }
  const payload = parseJson(value);
  if (payload === null || !isText(payload.mfaSessionToken) || !Array.isArray(payload.factors)) {
    return null;
  }
  const factors: MfaFactor[] = [];
  for (const entry of payload.factors) {
    const factor = parseJson(entry);
    if (
      factor === null ||
      !isText(factor.id) ||
      !isText(factor.type) ||
      typeof factor.enabled !== "boolean"
    ) {
      return null;
    }
    factors.push({ id: factor.id, type: factor.type, enabled: factor.enabled });
  }
  return { mfaSessionToken: payload.mfaSessionToken, factors };
}

async function readMfaPayload(): Promise<MfaPayload | null> {
  const raw = (await cookies()).get(MFA_COOKIE)?.value;
  if (raw === undefined) return null;
  const opened = openValue(sessionKey(), raw, MFA_COOKIE);
  return opened === null ? null : parseMfaPayload(opened);
}

async function writeSession(pair: TokenPair, tenant: string | null): Promise<SessionPayload> {
  const payload: SessionPayload = {
    subject: pair.account.id,
    username: pair.account.username,
    email: pair.account.email,
    accessToken: pair.accessToken,
    refreshToken: pair.refreshToken,
    expiresAt: Date.now() + pair.expiresIn * 1000,
    tenant,
  };
  await writeSealedCookie(SESSION_COOKIE, payload);
  return payload;
}

const refreshInFlight = new Map<string, Promise<IdentityResult<TokenPair>>>();

async function refreshSession(previous: SessionPayload): Promise<SessionPayload | null> {
  // Layout and page renders of one request, or a prefetch and the navigation
  // that follows it, can reach the refresh window together. The identity engine
  // reads a second use of the same refresh token as a replay and ends every
  // session of the account, so concurrent refreshes share one call.
  let inFlight = refreshInFlight.get(previous.refreshToken);
  if (inFlight === undefined) {
    const token = previous.refreshToken;
    inFlight = refreshToken(token).finally(() => refreshInFlight.delete(token));
    refreshInFlight.set(token, inFlight);
  }
  const result = await inFlight;
  if (!result.ok || result.value.account.id !== previous.subject) return null;
  return writeSession(result.value, previous.tenant);
}

export async function getSession(): Promise<Session> {
  const urls = [process.env.WMS_IDENTITY_URL, process.env.WMS_ENGINE_URL];
  if (urls.some((url) => url === undefined || url.trim() === "")) {
    return { status: "pending", reason: SESSION_PENDING_REASON };
  }
  const stored = await readSessionPayload();
  if (stored === null) return { status: "missing" };
  const current =
    stored.expiresAt - Date.now() <= REFRESH_AHEAD_MS ? await refreshSession(stored) : stored;
  if (current === null) {
    await clearCookie(SESSION_COOKIE);
    return { status: "expired" };
  }
  return {
    status: "signed-in",
    subject: current.subject,
    username: current.username,
    email: current.email,
    expiresAt: current.expiresAt,
    tenant: current.tenant,
  };
}

async function establishSession(pair: TokenPair): Promise<string | null> {
  const tenants = await activeTenants(pair.accessToken, null);
  const only = tenants.ok && tenants.value.items.length === 1 ? tenants.value.items[0] : undefined;
  const tenant = only === undefined ? null : only.id;
  await writeSession(pair, tenant);
  return tenant;
}

export async function signIn(email: string, password: string): Promise<SignInOutcome> {
  const result = await login({ email, password });
  if (!result.ok) return { ok: false, failure: result.failure };
  if (result.value.kind === "mfa") {
    await writeSealedCookie(
      MFA_COOKIE,
      { mfaSessionToken: result.value.mfaSessionToken, factors: result.value.factors },
      MFA_COOKIE_MAX_AGE_SECONDS,
    );
    return { ok: true, mfa: true };
  }
  return { ok: true, mfa: false, tenant: await establishSession(result.value.pair) };
}

export async function readMfaFactors(): Promise<readonly MfaFactor[] | null> {
  const pending = await readMfaPayload();
  return pending === null ? null : pending.factors;
}

export async function completeMfa(code: string): Promise<MfaOutcome> {
  const pending = await readMfaPayload();
  if (pending === null) return { ok: false, failure: "rejected" };
  const result = await loginWithMfa({ sessionToken: pending.mfaSessionToken, code });
  if (!result.ok) return { ok: false, failure: result.failure };
  const tenant = await establishSession(result.value);
  await clearCookie(MFA_COOKIE);
  return { ok: true, mfa: false, tenant };
}

/**
 * The access token and selected tenant of the signed-in session, read after
 * `getSession` has refreshed an expiring pair. Null without a signed-in
 * session; the token stays in the server module that calls the identity route.
 */
export async function signedInCall(): Promise<{ accessToken: string; tenant: string | null } | null> {
  const session = await getSession();
  if (session.status !== "signed-in") return null;
  const payload = await readSessionPayload();
  return payload === null ? null : { accessToken: payload.accessToken, tenant: payload.tenant };
}

export async function listTenants(): Promise<IdentityResult<TenantPage>> {
  const payload = await readSessionPayload();
  if (payload === null) return { ok: false, failure: "rejected" };
  return activeTenants(payload.accessToken, null);
}

export async function selectTenant(tenantId: string): Promise<boolean> {
  const payload = await readSessionPayload();
  if (payload === null) return false;
  const tenants = await activeTenants(payload.accessToken, null);
  if (!tenants.ok || !tenants.value.items.some((tenant) => tenant.id === tenantId)) return false;
  await writeSealedCookie(SESSION_COOKIE, { ...payload, tenant: tenantId });
  return true;
}

export async function signOut(): Promise<void> {
  const payload = await readSessionPayload();
  if (payload !== null) await logout(payload.accessToken, payload.tenant);
  await clearCookie(SESSION_COOKIE);
  await clearCookie(MFA_COOKIE);
}

/** Where a completed sign-in lands: the chosen console page, or the tenant choice first. */
export function landingPath(
  tenant: string | null,
  requested: FormDataEntryValue | null | undefined,
): string {
  return tenant === null ? "/scope" : (resumablePath(requested) ?? "/overview");
}

/** Why a screen withholds its reads: `unwired` names what a signed-in session is still missing on it. */
export function screenHoldReason(session: Session, unwired = ENGINE_READS_DISCONNECTED_REASON): string {
  if (session.status === "pending") return session.reason;
  if (session.status === "signed-in") return unwired;
  return NO_SESSION_REASON;
}
