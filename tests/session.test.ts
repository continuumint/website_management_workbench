import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cookieJar, lastCookieWrite, requestHeaders } from "./stubs/next-server";
import {
  ACCESS_TOKEN,
  defaultIdentityAnswers,
  type IdentityCall,
  MFA_FACTORS,
  MFA_SESSION_TOKEN,
  OFFLINE,
  REFRESH_TOKEN,
  stubIdentityRoute,
  TOKEN_PAIR,
} from "./stubs/identity-route";
import { MFA_COOKIE, SESSION_COOKIE } from "@/lib/session-cookie";
import {
  completeMfa,
  getSession,
  listTenants,
  readMfaFactors,
  selectTenant,
  SESSION_PENDING_REASON,
  openValue,
  sealValue,
  sessionKey,
  signIn,
  signOut,
} from "@/server/session";

const KEY = randomBytes(32);
const ROUTES = {
  WMS_IDENTITY_URL: "http://identity.test/wmi-local/identity_graphql",
  WMS_ENGINE_URL: "http://engine.test/wme-local/website_management_graphql",
  WMS_SESSION_KEY: KEY.toString("base64"),
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MFA_REQUIRED = {
  authToken: null,
  refreshToken: null,
  requiresMfa: true,
  mfaSessionToken: MFA_SESSION_TOKEN,
  mfaFactors: MFA_FACTORS,
};
const EXPIRING = { data: { login: { ...TOKEN_PAIR, expiresIn: 30 } } };

function refreshCalls(calls: IdentityCall[]): IdentityCall[] {
  return calls.filter((call) => call.query.includes("refreshToken(input"));
}

describe("sealing and opening a cookie value", () => {
  it("round-trips the plaintext as one base64url string", () => {
    const sealed = sealValue(KEY, '{"accessToken":"secret"}', SESSION_COOKIE);
    expect(sealed).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(sealed).not.toContain("secret");
    expect(openValue(KEY, sealed, SESSION_COOKIE)).toBe('{"accessToken":"secret"}');
  });

  it("seals the same value differently each time", () => {
    const first = sealValue(KEY, "same", SESSION_COOKIE);
    const second = sealValue(KEY, "same", SESSION_COOKIE);
    expect(first).not.toBe(second);
    expect(openValue(KEY, second, SESSION_COOKIE)).toBe("same");
  });

  it("rejects a value that was changed after sealing", () => {
    const sealed = sealValue(KEY, '{"tenant":"tenant-a"}', SESSION_COOKIE);
    const flipped = `${sealed.slice(0, 10)}${sealed[10] === "A" ? "B" : "A"}${sealed.slice(11)}`;
    expect(openValue(KEY, flipped, SESSION_COOKIE)).toBeNull();
  });

  it("rejects another key, another cookie name and text that was never sealed", () => {
    const sealed = sealValue(KEY, "payload", SESSION_COOKIE);
    expect(openValue(randomBytes(32), sealed, SESSION_COOKIE)).toBeNull();
    expect(openValue(KEY, sealed, MFA_COOKIE)).toBeNull();
    expect(openValue(KEY, "not-a-sealed-value", SESSION_COOKIE)).toBeNull();
    expect(openValue(KEY, "AAAA", SESSION_COOKIE)).toBeNull();
  });
});

describe("sessionKey", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("decodes 32 random bytes from base64", () => {
    vi.stubEnv("WMS_SESSION_KEY", KEY.toString("base64"));
    expect(sessionKey()).toEqual(KEY);
  });

  it("refuses a missing key and a key of another length", () => {
    vi.stubEnv("WMS_SESSION_KEY", undefined);
    expect(() => sessionKey()).toThrow("WMS_SESSION_KEY");
    vi.stubEnv("WMS_SESSION_KEY", randomBytes(16).toString("base64"));
    expect(() => sessionKey()).toThrow("WMS_SESSION_KEY");
  });
});

describe("getSession", () => {
  let calls: IdentityCall[];

  beforeEach(() => {
    cookieJar.clear();
    for (const [name, value] of Object.entries(ROUTES)) vi.stubEnv(name, value);
    calls = stubIdentityRoute(defaultIdentityAnswers());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("is pending and sends nothing while a route URL is unset", async () => {
    vi.stubEnv("WMS_ENGINE_URL", "  ");
    cookieJar.set(SESSION_COOKIE, "any-value");
    expect(await getSession()).toEqual({ status: "pending", reason: SESSION_PENDING_REASON });
    expect(calls).toHaveLength(0);
  });

  it("is missing without a cookie and sends nothing", async () => {
    expect(await getSession()).toEqual({ status: "missing" });
    expect(calls).toHaveLength(0);
  });

  it("is missing for a cookie that does not decrypt", async () => {
    cookieJar.set(SESSION_COOKIE, "tampered-or-foreign-value");
    expect(await getSession()).toEqual({ status: "missing" });
  });

  it("is signed in from the sealed cookie, which holds the tokens, without a network call", async () => {
    await signIn("ada@example.test", "Fictional-Pass-1");
    const stored = cookieJar.get(SESSION_COOKIE) ?? "";
    expect(stored).not.toContain("fictional-access-token");
    expect(stored).not.toContain("fictional-refresh-token");

    const before = calls.length;
    const session = await getSession();
    expect(session).toEqual({
      status: "signed-in",
      subject: "account-1",
      username: "Ada Admin",
      email: "ada@example.test",
      expiresAt: expect.any(Number),
      tenant: null,
    });
    expect(calls).toHaveLength(before);
    expect(JSON.stringify(session)).not.toContain("fictional-access-token");
    expect(JSON.stringify(session)).not.toContain("fictional-refresh-token");
  });

  it("writes the cookie httpOnly, SameSite=Lax, path / and not secure over HTTP", async () => {
    await signIn("ada@example.test", "Fictional-Pass-1");
    expect(lastCookieWrite(SESSION_COOKIE)?.options).toEqual({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: false,
    });
  });

  it("marks the cookie secure when the request came in over HTTPS", async () => {
    requestHeaders.set("x-forwarded-proto", "https");
    await signIn("ada@example.test", "Fictional-Pass-1");
    expect(lastCookieWrite(SESSION_COOKIE)?.options.secure).toBe(true);
  });

  it("refreshes within 60 seconds of expiry and stays signed in without the idempotency argument", async () => {
    calls = stubIdentityRoute(defaultIdentityAnswers({ login: EXPIRING }));
    await signIn("ada@example.test", "Fictional-Pass-1");
    expect((await getSession()).status).toBe("signed-in");

    const refresh = refreshCalls(calls);
    expect(refresh).toHaveLength(1);
    expect(refresh[0]?.variables).toEqual({ i: { refreshToken: REFRESH_TOKEN } });

    expect((await getSession()).status).toBe("signed-in");
    expect(refreshCalls(calls)).toHaveLength(1);
  });

  it("shares one refresh between reads that reach the window together", async () => {
    calls = stubIdentityRoute(defaultIdentityAnswers({ login: EXPIRING }));
    await signIn("ada@example.test", "Fictional-Pass-1");
    const sessions = await Promise.all([getSession(), getSession()]);
    expect(sessions.map((session) => session.status)).toEqual(["signed-in", "signed-in"]);
    expect(refreshCalls(calls)).toHaveLength(1);
  });

  it("is expired, and clears the cookie, when the refresh is refused", async () => {
    calls = stubIdentityRoute(
      defaultIdentityAnswers({
        login: EXPIRING,
        refreshToken: { errors: [{ message: "Refresh token is not valid" }] },
      }),
    );
    await signIn("ada@example.test", "Fictional-Pass-1");
    expect(await getSession()).toEqual({ status: "expired" });
    expect(cookieJar.get(SESSION_COOKIE)).toBeUndefined();
    expect(await getSession()).toEqual({ status: "missing" });
  });

  it("refuses to start when the sealing key is missing", async () => {
    vi.stubEnv("WMS_SESSION_KEY", undefined);
    cookieJar.set(SESSION_COOKIE, "present-but-unopenable");
    await expect(getSession()).rejects.toThrow("WMS_SESSION_KEY");
  });
});

describe("signIn", () => {
  let calls: IdentityCall[];

  beforeEach(() => {
    cookieJar.clear();
    for (const [name, value] of Object.entries(ROUTES)) vi.stubEnv(name, value);
    calls = stubIdentityRoute(defaultIdentityAnswers());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("answers rejected for a refused sign-in, writes no cookie and keeps the server message out", async () => {
    calls = stubIdentityRoute(
      defaultIdentityAnswers({ login: { errors: [{ message: "Password wrong for ada@example.test" }] } }),
    );
    const outcome = await signIn("ada@example.test", "wrong");
    expect(outcome).toEqual({ ok: false, failure: "rejected" });
    expect(JSON.stringify(outcome)).not.toContain("Password wrong");
    expect(cookieJar.get(SESSION_COOKIE)).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  it("answers unreachable when the identity route does not answer", async () => {
    calls = stubIdentityRoute(() => OFFLINE);
    expect(await signIn("ada@example.test", "Fictional-Pass-1")).toEqual({
      ok: false,
      failure: "unreachable",
    });
    expect(cookieJar.get(SESSION_COOKIE)).toBeUndefined();
  });

  it("answers rejected when the sign-in answer carries no session", async () => {
    calls = stubIdentityRoute(defaultIdentityAnswers({ login: { data: { login: null } } }));
    expect(await signIn("ada@example.test", "Fictional-Pass-1")).toEqual({
      ok: false,
      failure: "rejected",
    });
    expect(cookieJar.get(SESSION_COOKIE)).toBeUndefined();
  });

  it("leaves two tenants for the scope page and selects none", async () => {
    const outcome = await signIn("ada@example.test", "Fictional-Pass-1");
    expect(outcome).toEqual({ ok: true, mfa: false, tenant: null });
    expect(await getSession()).toMatchObject({ status: "signed-in", tenant: null });
  });

  it("selects the only tenant of the account at sign-in", async () => {
    const only = [{ id: "tenant-a", tenantName: "Tenant A", isPrimary: true }];
    calls = stubIdentityRoute(
      defaultIdentityAnswers({
        activeTenants: { data: { activeTenants: { items: only, total: 1, limit: 100, offset: 0 } } },
      }),
    );
    expect(await signIn("ada@example.test", "Fictional-Pass-1")).toEqual({
      ok: true,
      mfa: false,
      tenant: "tenant-a",
    });
    expect(await getSession()).toMatchObject({ status: "signed-in", tenant: "tenant-a" });
  });

  it("opens the second step with a five-minute cookie and no session cookie", async () => {
    calls = stubIdentityRoute(defaultIdentityAnswers({ login: { data: { login: MFA_REQUIRED } } }));
    expect(await signIn("ada@example.test", "Fictional-Pass-1")).toEqual({ ok: true, mfa: true });
    expect(cookieJar.get(SESSION_COOKIE)).toBeUndefined();
    expect(lastCookieWrite(MFA_COOKIE)?.options).toMatchObject({ maxAge: 300, httpOnly: true });
    expect(await readMfaFactors()).toEqual(MFA_FACTORS);
  });

  it("completes the second step once and clears its cookie", async () => {
    calls = stubIdentityRoute(defaultIdentityAnswers({ login: { data: { login: MFA_REQUIRED } } }));
    await signIn("ada@example.test", "Fictional-Pass-1");
    const before = calls.length;
    expect(await completeMfa("123456")).toEqual({ ok: true, mfa: false, tenant: null });

    const second = calls.slice(before);
    expect(second).toHaveLength(2);
    expect(second[0]?.variables).toEqual({ i: { sessionToken: MFA_SESSION_TOKEN, code: "123456" } });
    expect(second[0]?.headers["Part-Id"]).toMatch(UUID);
    expect(second[0]?.headers).not.toHaveProperty("Authorization");
    expect(cookieJar.get(MFA_COOKIE)).toBeUndefined();
    expect(await getSession()).toMatchObject({ status: "signed-in" });
  });

  it("keeps the second-step cookie when the code is refused", async () => {
    calls = stubIdentityRoute(
      defaultIdentityAnswers({
        login: { data: { login: MFA_REQUIRED } },
        loginWithMfa: { errors: [{ message: "Code incorrect" }] },
      }),
    );
    await signIn("ada@example.test", "Fictional-Pass-1");
    expect(await completeMfa("000000")).toEqual({ ok: false, failure: "rejected" });
    expect(cookieJar.get(MFA_COOKIE)).toBeDefined();
    expect(cookieJar.get(SESSION_COOKIE)).toBeUndefined();
  });
});

describe("tenant choice and sign-out", () => {
  let calls: IdentityCall[];

  beforeEach(async () => {
    cookieJar.clear();
    for (const [name, value] of Object.entries(ROUTES)) vi.stubEnv(name, value);
    calls = stubIdentityRoute(defaultIdentityAnswers());
    await signIn("ada@example.test", "Fictional-Pass-1");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("lists the tenants with the access token and no Part-Id before a tenant is chosen", async () => {
    const before = calls.length;
    expect(await listTenants()).toEqual({
      ok: true,
      value: {
        items: [
          { id: "tenant-a", name: "Tenant A", isPrimary: true },
          { id: "tenant-b", name: "Tenant B", isPrimary: false },
        ],
        total: 2,
      },
    });
    const listed = calls.slice(before);
    expect(listed).toHaveLength(1);
    expect(listed[0]?.headers.Authorization).toBe(`Bearer ${ACCESS_TOKEN}`);
    expect(listed[0]?.headers).not.toHaveProperty("Part-Id");
  });

  it("writes a tenant the account holds and refuses one it does not", async () => {
    expect(await selectTenant("tenant-b")).toBe(true);
    expect(await getSession()).toMatchObject({ status: "signed-in", tenant: "tenant-b" });
    expect(await selectTenant("tenant-zzz")).toBe(false);
    expect(await getSession()).toMatchObject({ status: "signed-in", tenant: "tenant-b" });
  });

  it("signs out at the identity engine with the chosen tenant as Part-Id, then clears the cookies", async () => {
    await selectTenant("tenant-b");
    const before = calls.length;
    await signOut();
    const signOutCalls = calls.slice(before).filter((call) => call.query.includes("logout("));
    expect(signOutCalls).toHaveLength(1);
    expect(signOutCalls[0]?.headers).toMatchObject({
      Authorization: `Bearer ${ACCESS_TOKEN}`,
      "Part-Id": "tenant-b",
    });
    expect(cookieJar.get(SESSION_COOKIE)).toBeUndefined();
    expect(cookieJar.get(MFA_COOKIE)).toBeUndefined();
    expect(await getSession()).toEqual({ status: "missing" });
  });
});
