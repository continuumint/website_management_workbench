import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { type GatewayClient, GatewayPendingError } from "@/types/gateway";
import { IdentityGatewayClient } from "@/server/identity-gateway";
import {
  defaultIdentityAnswers,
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

describe("IdentityGatewayClient.listMemberships (GW-C3)", () => {
  it("returns one membership per activeTenants row", async () => {
    const { client } = sessionGateway({});
    await expect(client.listMemberships("account-1")).resolves.toEqual([
      { partitionId: "tenant-a", tenantUuid: "tenant-a", siteUuids: [] },
      { partitionId: "tenant-b", tenantUuid: "tenant-b", siteUuids: [] },
    ]);
    expect(TENANTS.map((tenant) => tenant.id)).toEqual(["tenant-a", "tenant-b"]);
  });

  it("reads the first 200 rows with the session's token and the selected tenant", async () => {
    const { calls, client } = sessionGateway({});
    await client.listMemberships("account-1");
    const call = calls[0] as IdentityCall;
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
