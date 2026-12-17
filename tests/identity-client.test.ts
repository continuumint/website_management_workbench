import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  activeTenants,
  type IdentityRequest,
  login,
  loginWithMfa,
  logout,
  me,
  refreshToken,
  registerTenant,
  revokeUserRole,
  users,
} from "@/server/identity";

const ROUTE = "http://identity.test/wmi-local/identity_graphql";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ACCOUNT = { id: "account-1", username: "Ada Admin", email: "ada@example.test" };
/** The token pair as the identity route returns it. */
const WIRE_PAIR = {
  authToken: "fictional-access-token",
  refreshToken: "fictional-refresh-token",
  expiresIn: 3600,
  user: ACCOUNT,
};
/** The same pair as the client hands it to the session. */
const PAIR = {
  accessToken: "fictional-access-token",
  refreshToken: "fictional-refresh-token",
  expiresIn: 3600,
  account: ACCOUNT,
};
const CREDENTIALS = { email: "ada@example.test", password: "Fictional-Pass-1" };

type Sent = { url: string; headers: Record<string, string>; query: string; variables: Record<string, unknown> };

/** A transport that records each request and answers from a fixed list. */
function scriptedTransport(...answers: Array<{ status: number; body: unknown } | Error>) {
  const sent: Sent[] = [];
  let next = 0;
  const transport = async (request: IdentityRequest) => {
    // Bodies come from this module's own client, so the JSON shape is known.
    const body = JSON.parse(request.body) as { query: string; variables: Record<string, unknown> };
    sent.push({ url: request.url, headers: { ...request.headers }, query: body.query, variables: body.variables });
    const answer = answers[next];
    next += 1;
    if (answer === undefined) throw new Error("No scripted answer left");
    if (answer instanceof Error) throw answer;
    return answer;
  };
  return { sent, transport };
}

beforeEach(() => {
  vi.stubEnv("WMS_IDENTITY_URL", ROUTE);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("identity calls", () => {
  it("sends the login document and credentials to the identity route as an anonymous call", async () => {
    const { sent, transport } = scriptedTransport({ status: 200, body: { data: { login: WIRE_PAIR } } });
    expect(await login(CREDENTIALS, transport)).toEqual({ ok: true, value: { kind: "session", pair: PAIR } });

    expect(sent).toHaveLength(1);
    expect(sent[0]?.url).toBe(ROUTE);
    expect(sent[0]?.query).toBe(
      "mutation L($i: AuthLoginInput!) { login(input: $i) { authToken refreshToken expiresIn user { id username email } requiresMfa mfaSessionToken mfaType mfaFactors { id type enabled } } }",
    );
    expect(sent[0]?.variables).toEqual({ i: CREDENTIALS });
    expect(sent[0]?.headers["content-type"]).toBe("application/json");
    expect(sent[0]?.headers["Part-Id"]).toMatch(UUID);
    expect(sent[0]?.headers).not.toHaveProperty("Authorization");
  });

  it("reads the second factor from a sign-in answer that requires one", async () => {
    const factors = [{ id: "factor-1", type: "TOTP", enabled: true }];
    const { transport } = scriptedTransport({
      status: 200,
      body: { data: { login: { authToken: null, refreshToken: null, requiresMfa: true, mfaSessionToken: "one-time", mfaFactors: factors } } },
    });
    expect(await login(CREDENTIALS, transport)).toEqual({
      ok: true,
      value: { kind: "mfa", mfaSessionToken: "one-time", factors },
    });
  });

  it("completes the second step with the one-time token and the code, as an anonymous call", async () => {
    const { sent, transport } = scriptedTransport({
      status: 200,
      body: { data: { loginWithMfa: WIRE_PAIR } },
    });
    expect(await loginWithMfa({ sessionToken: "one-time", code: "123456" }, transport)).toEqual({
      ok: true,
      value: PAIR,
    });
    expect(sent[0]?.query).toBe(
      "mutation M($i: AuthMfaInput!) { loginWithMfa(input: $i) { authToken refreshToken expiresIn user { id username email } } }",
    );
    expect(sent[0]?.variables).toEqual({ i: { sessionToken: "one-time", code: "123456" } });
    expect(sent[0]?.headers["Part-Id"]).toMatch(UUID);
    expect(sent[0]?.headers).not.toHaveProperty("Authorization");
  });

  it("refreshes as an anonymous call with one document and no idempotency argument", async () => {
    const answer = { status: 200, body: { data: { refreshToken: WIRE_PAIR } } };
    const { sent, transport } = scriptedTransport(answer, answer);
    expect(await refreshToken("fictional-refresh-token", transport)).toEqual({ ok: true, value: PAIR });
    expect(await refreshToken("fictional-refresh-token", transport)).toEqual({ ok: true, value: PAIR });

    expect(sent).toHaveLength(2);
    expect(sent[0]?.query).toBe(
      "mutation R($i: AuthRefreshInput!) { refreshToken(input: $i) { authToken refreshToken expiresIn user { id username email } } }",
    );
    expect(sent[0]?.variables).toEqual({ i: { refreshToken: "fictional-refresh-token" } });
    expect(sent[1]?.variables).toEqual({ i: { refreshToken: "fictional-refresh-token" } });
    expect(sent[0]?.headers).not.toHaveProperty("Authorization");
  });

  it("sends the access token and the given Part-Id on a call with a token", async () => {
    const { sent, transport } = scriptedTransport({ status: 200, body: { data: { logout: true } } });
    expect(await logout("fictional-access-token", "tenant-a", transport)).toEqual({ ok: true, value: true });
    expect(sent[0]?.query).toBe("mutation O($k: ID!) { logout(idempotencyKey: $k) }");
    expect(String(sent[0]?.variables.k)).toMatch(UUID);
    expect(sent[0]?.headers).toMatchObject({
      Authorization: "Bearer fictional-access-token",
      "Part-Id": "tenant-a",
    });
  });

  it("sends no Part-Id on a token call made before a tenant is chosen", async () => {
    const { sent, transport } = scriptedTransport({ status: 200, body: { data: { me: ACCOUNT } } });
    expect(await me("fictional-access-token", null, transport)).toEqual({
      ok: true,
      value: { ...ACCOUNT, status: null, roles: [] },
    });
    expect(sent[0]?.query).toBe("query Me { me { id username email status roles } }");
    expect(sent[0]?.variables).toEqual({});
    expect(sent[0]?.headers.Authorization).toBe("Bearer fictional-access-token");
    expect(sent[0]?.headers).not.toHaveProperty("Part-Id");
  });

  it("reads the status and the platform role codes of the caller from me", async () => {
    const caller = { ...ACCOUNT, status: "ACTIVE", roles: ["platform:super_admin"] };
    const { transport } = scriptedTransport({ status: 200, body: { data: { me: caller } } });
    expect(await me("fictional-access-token", "tenant-a", transport)).toEqual({
      ok: true,
      value: caller,
    });
  });

  it("lists the tenants with their name, primary flag and the total", async () => {
    const { sent, transport } = scriptedTransport({
      status: 200,
      body: {
        data: {
          activeTenants: {
            items: [{ id: "tenant-a", tenantName: "Tenant A", isPrimary: true }],
            total: 1,
            limit: 100,
            offset: 0,
          },
        },
      },
    });
    expect(await activeTenants("fictional-access-token", "tenant-a", {}, transport)).toEqual({
      ok: true,
      value: { items: [{ id: "tenant-a", name: "Tenant A", isPrimary: true }], total: 1 },
    });
    expect(sent[0]?.query).toBe(
      "query T($limit: Int, $offset: Int) { activeTenants(limit: $limit, offset: $offset) { items { id tenantName isPrimary } total limit offset } }",
    );
  });

  it("lists accounts with the filter the caller's right allows, paging with after as a string", async () => {
    const row = { ...ACCOUNT, displayName: "Ada", status: "ACTIVE" };
    const { sent, transport } = scriptedTransport({
      status: 200,
      body: { data: { users: { items: [row], total: 1, limit: 200, offset: 0 } } },
    });
    expect(await users("fictional-access-token", "tenant-a", { tenantId: "tenant-a" }, { offset: 0 }, transport)).toEqual({
      ok: true,
      value: { items: [{ id: ACCOUNT.id, username: ACCOUNT.username, email: ACCOUNT.email, displayName: "Ada", status: "ACTIVE" }], total: 1 },
    });
    expect(sent[0]?.query).toBe(
      "query Users($first: Int, $after: String, $filter: UserFilterInput) { users(first: $first, after: $after, filter: $filter) { items { id username email displayName status } total limit offset } }",
    );
    expect(sent[0]?.variables).toEqual({ filter: { tenantId: "tenant-a" }, first: 200, after: "0" });
  });

  it("gives every administration mutation a fresh idempotency key and keeps the server's message on a refusal", async () => {
    const { sent, transport } = scriptedTransport(
      { status: 200, body: { data: { revokeUserRole: { id: "account-2" } } } },
      { status: 200, body: { errors: [{ message: "平台管理员不能撤收自己持有的平台角色。" }] } },
    );
    const assignment = { userId: "account-2", roleId: "role-1" };
    expect(await revokeUserRole("fictional-access-token", "tenant-a", assignment, transport)).toEqual({
      ok: true,
      value: { id: "account-2" },
    });
    expect(await revokeUserRole("fictional-access-token", "tenant-a", assignment, transport)).toEqual({
      ok: false,
      failure: "rejected",
      message: "平台管理员不能撤收自己持有的平台角色。",
    });
    expect(sent).toHaveLength(2);
    expect(sent[0]?.query).toBe(
      "mutation RevokeRole($k: ID!, $userId: ID!, $roleId: ID!) { revokeUserRole(idempotencyKey: $k, userId: $userId, roleId: $roleId) { id } }",
    );
    expect(String(sent[0]?.variables.k)).toMatch(UUID);
    expect(String(sent[1]?.variables.k)).toMatch(UUID);
    expect(sent[0]?.variables.k).not.toBe(sent[1]?.variables.k);
    expect(sent[0]?.variables).toMatchObject(assignment);
    expect(sent[0]?.headers).toMatchObject({ Authorization: "Bearer fictional-access-token", "Part-Id": "tenant-a" });
  });

  it("registers a tenant under its partition id and reports an unreachable identity service without a message", async () => {
    const { sent, transport } = scriptedTransport(
      { status: 200, body: { data: { registerTenant: { id: "tenant-c", tenantName: "Tenant C", status: "ACTIVE" } } } },
      new TypeError("fetch failed"),
    );
    expect(
      await registerTenant("fictional-access-token", null, { partId: "tenant-c", tenantName: "Tenant C" }, transport),
    ).toEqual({
      ok: true,
      value: { id: "tenant-c", name: "Tenant C", status: "ACTIVE" },
    });
    expect(
      await registerTenant("fictional-access-token", null, { partId: "tenant-c", tenantName: "Tenant C" }, transport),
    ).toEqual({ ok: false, failure: "unreachable", message: null });
    expect(sent).toHaveLength(2);
    expect(sent[0]?.query).toBe(
      "mutation RegisterTenant($k: ID!, $partId: ID!, $tenantName: String!) { registerTenant(idempotencyKey: $k, partId: $partId, tenantName: $tenantName) { id tenantName status } }",
    );
    expect(sent[0]?.variables).toMatchObject({ partId: "tenant-c", tenantName: "Tenant C" });
    expect(String(sent[0]?.variables.k)).toMatch(UUID);
    expect(sent[0]?.headers).not.toHaveProperty("Part-Id");
  });
});

describe("identity answers that grant nothing", () => {
  it("answers rejected for a GraphQL error sent with HTTP 200, keeping the server message out", async () => {
    const { transport } = scriptedTransport({
      status: 200,
      body: { errors: [{ message: "Login failed for this account" }] },
    });
    const result = await login(CREDENTIALS, transport);
    expect(result).toEqual({ ok: false, failure: "rejected" });
    expect(JSON.stringify(result)).not.toContain("Login failed");
  });

  it("answers rejected for a refused HTTP status without a GraphQL error body", async () => {
    const { transport } = scriptedTransport({ status: 401, body: { data: null } });
    expect(await me("expired-token", "tenant-a", transport)).toEqual({ ok: false, failure: "rejected" });
  });

  it("answers rejected for an answer of HTTP 200 that carries no data", async () => {
    const { transport } = scriptedTransport({ status: 200, body: { data: { login: null } } });
    expect(await login(CREDENTIALS, transport)).toEqual({ ok: false, failure: "rejected" });
  });

  it("answers rejected when logout does not return true", async () => {
    const { transport } = scriptedTransport({ status: 200, body: { data: { logout: false } } });
    expect(await logout("fictional-access-token", "tenant-a", transport)).toEqual({
      ok: false,
      failure: "rejected",
    });
  });

  it("answers unreachable when the transport fails or the server errors", async () => {
    const dropped = scriptedTransport(new TypeError("fetch failed"));
    expect(await login(CREDENTIALS, dropped.transport)).toEqual({ ok: false, failure: "unreachable" });
    const broken = scriptedTransport({ status: 503, body: null });
    expect(await activeTenants("fictional-access-token", "tenant-a", {}, broken.transport)).toEqual({
      ok: false,
      failure: "unreachable",
    });
  });

  it("refuses to call an identity route that is not an http(s) URL", async () => {
    vi.stubEnv("WMS_IDENTITY_URL", "not a url");
    const { sent, transport } = scriptedTransport({ status: 200, body: { data: { me: ACCOUNT } } });
    await expect(me("fictional-access-token", "tenant-a", transport)).rejects.toThrow("WMS_IDENTITY_URL");
    expect(sent).toHaveLength(0);
  });
});
