import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { type GatewayClient, GatewayPendingError } from "@/types/gateway";
import { IdentityGatewayClient } from "@/server/identity-gateway";
import {
  defaultIdentityAnswers,
  ENGINE_URL,
  IDENTITY_URL,
  OFFLINE,
  platformCaller,
  stubIdentityRoute,
  TENANTS,
  type IdentityCall,
} from "./stubs/identity-route";
import "./stubs/next-server";

const SESSION = { accessToken: "fictional-access-token", partId: "tenant-a" };

beforeEach(() => {
  vi.stubEnv("WMS_IDENTITY_URL", IDENTITY_URL);
  vi.stubEnv("WMS_ENGINE_URL", ENGINE_URL);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function sessionGateway(answers: Record<string, unknown>) {
  const calls = stubIdentityRoute(defaultIdentityAnswers(answers));
  const client: GatewayClient = new IdentityGatewayClient(SESSION.accessToken, SESSION.partId);
  return { calls, client };
}

describe("IdentityGatewayClient.readPrincipalClaims (GW-C2)", () => {
  it("names the signed-in account as the subject and one cap: capability per role", async () => {
    const { client } = sessionGateway({ me: platformCaller() });
    await expect(client.readPrincipalClaims("account-1")).resolves.toEqual({
      subject: "account-1",
      capabilities: ["cap:platform:super_admin"],
    });
  });

  it("asks me with the session's token and the selected tenant", async () => {
    const { calls, client } = sessionGateway({ me: platformCaller() });
    await client.readPrincipalClaims("account-1");
    const call = calls[0]!;
    expect(call.url).toBe(IDENTITY_URL);
    expect(call.headers.Authorization).toBe("Bearer fictional-access-token");
    expect(call.headers["Part-Id"]).toBe("tenant-a");
    expect(call.query).toMatch(/^\s*query Me \{ me \{ id username email status roles \} \}/);
  });

  it("raises the pending marker when me answers with null", async () => {
    const { client } = sessionGateway({ me: { data: { me: null } } });
    const failure = await client.readPrincipalClaims("account-1").then(
      () => null,
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(GatewayPendingError);
    expect((failure as Error).message).toContain("me");
  });

  it("raises the pending marker when the identity route refuses me", async () => {
    const { client } = sessionGateway({ me: { errors: [{ message: "not yours" }] } });
    await expect(client.readPrincipalClaims("account-1")).rejects.toBeInstanceOf(GatewayPendingError);
  });

  it("raises an ordinary failure when the identity route does not answer", async () => {
    const { client } = sessionGateway({ me: OFFLINE });
    const failure = await client.readPrincipalClaims("account-1").then(
      () => null,
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(Error);
    expect(failure).not.toBeInstanceOf(GatewayPendingError);
  });
});

/** The engine's `siteList` answer: the sites of the selected partition. */
function siteListAnswer(...siteUuids: string[]) {
  return {
    data: {
      siteList: {
        pageSize: 200,
        pageNumber: 1,
        total: siteUuids.length,
        siteList: siteUuids.map((siteUuid) => ({ siteUuid })),
      },
    },
  };
}

describe("IdentityGatewayClient.listMemberships (GW-C3)", () => {
  it("returns one membership per activeTenants row", async () => {
    const { client } = sessionGateway({ siteList: siteListAnswer() });
    await expect(client.listMemberships("account-1")).resolves.toEqual([
      { partitionId: "tenant-a", tenantUuid: "tenant-a", siteUuids: [] },
      { partitionId: "tenant-b", tenantUuid: "tenant-b", siteUuids: [] },
    ]);
    expect(TENANTS.map((tenant) => tenant.id)).toEqual(["tenant-a", "tenant-b"]);
  });

  it("records the engine's sites on the selected partition's membership", async () => {
    const { client } = sessionGateway({ siteList: siteListAnswer("site-1", "site-2") });
    await expect(client.listMemberships("account-1")).resolves.toEqual([
      { partitionId: "tenant-a", tenantUuid: "tenant-a", siteUuids: ["site-1", "site-2"] },
      { partitionId: "tenant-b", tenantUuid: "tenant-b", siteUuids: [] },
    ]);
  });

  it("reads one page of up to 200 sites from the engine route with the session's token and the selected tenant", async () => {
    const { calls, client } = sessionGateway({ siteList: siteListAnswer("site-1") });
    await client.listMemberships("account-1");
    expect(calls).toHaveLength(2);
    const call = calls[1] as IdentityCall;
    expect(call.url).toBe(ENGINE_URL);
    expect(call.headers.Authorization).toBe("Bearer fictional-access-token");
    expect(call.headers["Part-Id"]).toBe("tenant-a");
    expect(call.query).toMatch(/^query SiteListQuery\(\$pageNumber: Int, \$limit: Int/);
    expect(call.variables).toEqual({ pageNumber: 1, limit: 200 });
  });

  it("keeps a partition the engine lists no site for as the empty site list", async () => {
    const nothing = sessionGateway({ siteList: { data: { siteList: null } } });
    await expect(nothing.client.listMemberships("account-1")).resolves.toMatchObject([
      { siteUuids: [] },
      { siteUuids: [] },
    ]);
  });

  it("raises the pending marker when the engine refuses the site list, never an empty site list", async () => {
    const refused = sessionGateway({
      siteList: { data: { siteList: { error: { code: "FORBIDDEN", message: "Fictional denial." } } } },
    });
    const failure = await refused.client.listMemberships("account-1").then(
      () => null,
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(GatewayPendingError);
    expect((failure as Error).message).toContain("FORBIDDEN");
    const graphql = sessionGateway({ siteList: { errors: [{ message: "not yours" }] } });
    await expect(graphql.client.listMemberships("account-1")).rejects.toBeInstanceOf(GatewayPendingError);
  });

  it("raises an ordinary failure, never an empty site list, when the engine does not answer", async () => {
    const { client } = sessionGateway({ siteList: OFFLINE });
    const failure = await client.listMemberships("account-1").then(
      () => null,
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(Error);
    expect(failure).not.toBeInstanceOf(GatewayPendingError);
    expect((failure as Error).message).toContain("siteList");
  });

  it("refuses to read sites without a selected tenant, before any route is called", async () => {
    const calls = stubIdentityRoute(defaultIdentityAnswers());
    const client: GatewayClient = new IdentityGatewayClient(SESSION.accessToken, null);
    await expect(client.listMemberships("account-1")).rejects.toThrow("no selected tenant");
    expect(calls).toHaveLength(0);
  });

  it("reads the first 200 tenant rows with the session's token and the selected tenant", async () => {
    const { calls, client } = sessionGateway({ siteList: siteListAnswer() });
    await client.listMemberships("account-1");
    const call = calls[0] as IdentityCall;
    expect(call.url).toBe(IDENTITY_URL);
    expect(call.headers.Authorization).toBe("Bearer fictional-access-token");
    expect(call.headers["Part-Id"]).toBe("tenant-a");
    expect(call.query).toMatch(/^\s*query T\(\$limit: Int, \$offset: Int\)/);
    expect(call.variables).toEqual({ limit: 200, offset: 0 });
  });

  it("raises the pending marker when the identity route refuses the tenant list", async () => {
    const { client } = sessionGateway({ activeTenants: { errors: [{ message: "not a member" }] } });
    await expect(client.listMemberships("account-1")).rejects.toBeInstanceOf(GatewayPendingError);
  });

  it("raises an ordinary failure when the identity route does not answer", async () => {
    const { client } = sessionGateway({ activeTenants: OFFLINE });
    const failure = await client.listMemberships("account-1").then(
      () => null,
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(Error);
    expect(failure).not.toBeInstanceOf(GatewayPendingError);
  });
});
