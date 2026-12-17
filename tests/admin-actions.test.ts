import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cookieJar } from "./stubs/next-server";
import {
  ACCESS_TOKEN,
  ACCOUNT_ROW,
  defaultIdentityAnswers,
  ENGINE_URL,
  engineTenantAnswer,
  type IdentityCall,
  IDENTITY_URL,
  OFFLINE,
  PLATFORM_ADMIN_ROLE,
  platformCaller,
  stubIdentityRoute,
} from "./stubs/identity-route";
import {
  adminAccess,
  assignPlatformRole,
  createAccount,
  createTenant,
  deleteAccount,
  revokePlatformRole,
} from "@/server/admin";
import { selectTenant, signIn } from "@/server/session";

const ROUTES = {
  WMS_IDENTITY_URL: IDENTITY_URL,
  WMS_ENGINE_URL: ENGINE_URL,
  WMS_SESSION_KEY: Buffer.alloc(32, 7).toString("base64"),
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ENGINE_ERROR = {
  data: {
    createTenant: {
      tenant: null,
      replayed: false,
      error: { code: "FORBIDDEN", message: "createTenant is a platform administrator operation" },
    },
  },
};

type Script = {
  identity?: Record<string, unknown>;
  engine?: unknown;
};

/** One stub for both routes: the identity answers come from the shared defaults, the engine answer from the script. */
function stubRoutes(script: Script = {}): IdentityCall[] {
  const identity = defaultIdentityAnswers(script.identity ?? {});
  const engine = script.engine === undefined ? engineTenantAnswer() : script.engine;
  return stubIdentityRoute((operation, variables, url) =>
    url === ENGINE_URL ? engine : identity(operation, variables, url),
  );
}

function engineCalls(calls: IdentityCall[]): IdentityCall[] {
  return calls.filter((call) => call.url === ENGINE_URL);
}

function identityCalls(calls: IdentityCall[], root: string): IdentityCall[] {
  return calls.filter((call) => call.url === IDENTITY_URL && call.query.includes(`{ ${root}(`));
}

async function signedInAsTenantAdmin(): Promise<void> {
  for (const [name, value] of Object.entries(ROUTES)) vi.stubEnv(name, value);
  stubRoutes();
  await signIn("ada@example.test", "Fictional-Pass-1");
  await selectTenant("tenant-b");
}

async function signedInAsPlatformAdmin(): Promise<{ before: number; calls: IdentityCall[] }> {
  for (const [name, value] of Object.entries(ROUTES)) vi.stubEnv(name, value);
  const calls = stubRoutes({ identity: { me: platformCaller() } });
  await signIn("ada@example.test", "Fictional-Pass-1");
  await selectTenant("tenant-b");
  return { before: calls.length, calls };
}

beforeEach(() => {
  cookieJar.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("tenant creation order", () => {
  it("asks the engine first and registers with the identity service second under the same new partition", async () => {
    const { before, calls } = await signedInAsPlatformAdmin();
    const outcome = await createTenant("North Wind");
    expect(outcome.ok).toBe(true);
    const actionCalls = calls.slice(before);
    const engine = engineCalls(actionCalls)[0];
    const registered = identityCalls(actionCalls, "registerTenant")[0];
    expect(engine?.url).toBe(ENGINE_URL);
    expect(engine?.headers["Part-Id"]).toMatch(UUID);
    expect(engine?.headers.Authorization).toBe(`Bearer ${ACCESS_TOKEN}`);
    expect(engine?.variables).toEqual({
      tenantName: "North Wind",
      hmacSecretRef: `wme-hmac/${String(engine?.headers["Part-Id"])}`,
      status: null,
    });
    expect(registered?.url).toBe(IDENTITY_URL);
    expect(registered?.query).toContain("registerTenant(");
    expect(registered?.variables).toMatchObject({ partId: engine?.headers["Part-Id"], tenantName: "North Wind" });
    expect(registered?.headers["Part-Id"]).toBe("tenant-b");
    if (outcome.ok) expect(outcome.partition).toBe(engine?.headers["Part-Id"]);
  });

  it("does not register the tenant when the engine fails, and shows the engine's message", async () => {
    const { before } = await signedInAsPlatformAdmin();
    const calls = stubRoutes({ identity: { me: platformCaller() }, engine: ENGINE_ERROR });
    const outcome = await createTenant("North Wind");
    expect(outcome).toEqual({
      ok: false,
      code: "failed",
      message: "createTenant is a platform administrator operation",
      partition: expect.stringMatching(UUID),
    });
    expect(identityCalls(calls, "registerTenant")).toHaveLength(0);
    expect(before).toBeGreaterThan(0);
  });

  it("does not register the tenant when the engine does not answer", async () => {
    await signedInAsPlatformAdmin();
    const calls = stubRoutes({ identity: { me: platformCaller() }, engine: OFFLINE });
    const outcome = await createTenant("North Wind");
    expect(outcome.ok).toBe(false);
    expect(identityCalls(calls, "registerTenant")).toHaveLength(0);
  });

  it("says the engine holds the partition when the registration fails, and a repeat reuses that partition", async () => {
    await signedInAsPlatformAdmin();
    const failingCalls = stubRoutes({
      identity: { me: platformCaller(), registerTenant: { errors: [{ message: "Registry refused the name." }] } },
      engine: engineTenantAnswer(true),
    });
    const first = await createTenant("North Wind");
    expect(first.ok).toBe(false);
    if (first.ok) throw new Error("expected the first registration to fail");
    expect(first.message).toContain("Registry refused the name.");
    expect(first.message).toContain(`The engine holds a tenant for partition ${first.partition}`);
    expect(first.partition).toMatch(UUID);

    const retryCalls = stubRoutes({ identity: { me: platformCaller() }, engine: engineTenantAnswer(true) });
    const second = await createTenant("North Wind", first.partition ?? null);
    expect(second.ok).toBe(true);
    const engine = engineCalls(retryCalls)[0];
    expect(engine?.headers["Part-Id"]).toBe(first.partition);
    expect(identityCalls(retryCalls, "registerTenant")[0]?.variables.partId).toBe(first.partition);
    void failingCalls;
  });

  it("generates a new partition when the earlier one is not a UUID", async () => {
    await signedInAsPlatformAdmin();
    const outcome = await createTenant("North Wind", "not-a-partition");
    expect(outcome.ok).toBe(true);
    expect(outcome.partition).toMatch(UUID);
  });

  it("refuses a tenant admin, and a caller that is no administrator, without asking the engine", async () => {
    await signedInAsTenantAdmin();
    const tenantCalls = stubRoutes();
    const denied = await createTenant("North Wind");
    expect(denied.ok).toBe(false);
    if (denied.ok) throw new Error("expected a denial");
    expect(denied.code).toBe("permission-denied");
    expect(tenantCalls.filter((call) => call.url === ENGINE_URL)).toHaveLength(0);
    expect(identityCalls(tenantCalls, "registerTenant")).toHaveLength(0);

    cookieJar.clear();
    const outsiderCalls = stubRoutes({ identity: { tenantMembers: { errors: [{ message: "not a member" }] } } });
    await signIn("ada@example.test", "Fictional-Pass-1");
    await selectTenant("tenant-b");
    const outsider = await createTenant("North Wind");
    expect(outsider.ok).toBe(false);
    if (outsider.ok) throw new Error("expected a denial");
    expect(outsider.code).toBe("permission-denied");
    expect(outsiderCalls.filter((call) => call.url === ENGINE_URL)).toHaveLength(0);
  });
});

describe("rights come from me and not from form data", () => {
  it("reads the platform role from me, and never from the request", async () => {
    await signedInAsPlatformAdmin();
    expect(await adminAccess()).toMatchObject({ kind: "platform", account: { roles: [PLATFORM_ADMIN_ROLE] } });
    stubRoutes({ identity: { me: { data: { me: { ...ACCOUNT_ROW, roles: [] } } } } });
    expect(await adminAccess()).toMatchObject({ kind: "tenant", tenant: "tenant-b" });
  });

  it("lets a tenant admin create an account only as a member of the selected tenant, whatever tenant the form names", async () => {
    await signedInAsTenantAdmin();
    const calls = stubRoutes();
    calls.length = 0;
    const outcome = await createAccount({
      username: "bob",
      displayName: "Bob",
      email: "bob@example.test",
      password: "Fictional-Pass-2",
      tenantId: "tenant-a",
    });
    expect(outcome.ok).toBe(true);
    const created = identityCalls(calls, "createUser")[0];
    expect(created?.variables.input).not.toHaveProperty("tenantId");
    expect(created?.headers["Part-Id"]).toBe("tenant-b");
    const joined = identityCalls(calls, "addUserToTenant")[0];
    expect(joined?.variables).toMatchObject({ tenantId: "tenant-b", userId: "account-2" });
  });

  it("sends the tenant a platform admin names in the create form, and no membership call", async () => {
    await signedInAsPlatformAdmin();
    const calls = stubRoutes({ identity: { me: platformCaller() } });
    calls.length = 0;
    const outcome = await createAccount({
      username: "bob",
      displayName: "Bob",
      email: "bob@example.test",
      password: "Fictional-Pass-2",
      tenantId: "tenant-a",
    });
    expect(outcome.ok).toBe(true);
    expect(identityCalls(calls, "createUser")[0]?.variables.input).toMatchObject({ tenantId: "tenant-a" });
    expect(identityCalls(calls, "addUserToTenant")).toHaveLength(0);
  });

  it("refuses the platform screens and actions for a tenant admin before any mutation is sent", async () => {
    await signedInAsTenantAdmin();
    const calls = stubRoutes();
    calls.length = 0;
    const revoked = await revokePlatformRole("account-2");
    expect(revoked.ok).toBe(false);
    if (revoked.ok) throw new Error("expected a denial");
    expect(revoked.code).toBe("permission-denied");
    const assigned = await assignPlatformRole("account-2");
    expect(assigned.ok).toBe(false);
    if (assigned.ok) throw new Error("expected a denial");
    expect(assigned.code).toBe("permission-denied");
    expect(identityCalls(calls, "revokeUserRole")).toHaveLength(0);
    expect(identityCalls(calls, "assignUserRole")).toHaveLength(0);
    expect(identityCalls(calls, "roles")).toHaveLength(0);
  });
});

describe("platform role on the caller's own account", () => {
  it("does not revoke the platform role from the platform admin's own account", async () => {
    const { calls } = await signedInAsPlatformAdmin();
    calls.length = 0;
    const outcome = await revokePlatformRole("account-1");
    expect(outcome.ok).toBe(false);
    expect(outcome.message).toContain("own account");
    expect(identityCalls(calls, "revokeUserRole")).toHaveLength(0);
    expect(identityCalls(calls, "roles")).toHaveLength(0);
  });

  it("revokes the role from another account with the platform role id", async () => {
    const { calls } = await signedInAsPlatformAdmin();
    calls.length = 0;
    const outcome = await revokePlatformRole("account-2");
    expect(outcome.ok).toBe(true);
    expect(identityCalls(calls, "roles")[0]?.variables).toEqual({ filter: { code: PLATFORM_ADMIN_ROLE }, first: 100, after: null });
    expect(identityCalls(calls, "revokeUserRole")[0]?.variables).toMatchObject({ userId: "account-2", roleId: "role-1" });
  });

  it("assigns the role to an account that does not hold it, after asking which roles it holds", async () => {
    const { calls } = await signedInAsPlatformAdmin();
    calls.length = 0;
    expect(await assignPlatformRole("account-2")).toMatchObject({ ok: true });
    expect(identityCalls(calls, "userRoles")[0]?.variables).toEqual({ userId: "account-2" });
    expect(identityCalls(calls, "assignUserRole")[0]?.variables).toMatchObject({ userId: "account-2", roleId: "role-1" });
  });
});

describe("deleting an account", () => {
  it("does nothing without the confirm step", async () => {
    await signedInAsTenantAdmin();
    const calls = stubRoutes();
    const outcome = await deleteAccount("account-2", false);
    expect(outcome.ok).toBe(false);
    expect(outcome.message).toContain("confirmation");
    expect(identityCalls(calls, "deleteUser")).toHaveLength(0);
  });

  it("deletes with the confirm step, each call under a fresh idempotency key", async () => {
    await signedInAsTenantAdmin();
    const calls = stubRoutes();
    expect((await deleteAccount("account-2", true)).ok).toBe(true);
    expect((await deleteAccount("account-2", true)).ok).toBe(true);
    const deletions = identityCalls(calls, "deleteUser");
    expect(deletions).toHaveLength(2);
    expect(deletions[0]?.variables).toMatchObject({ id: "account-2" });
    expect(String(deletions[0]?.variables.k)).toMatch(UUID);
    expect(deletions[0]?.variables.k).not.toBe(deletions[1]?.variables.k);
  });
});
