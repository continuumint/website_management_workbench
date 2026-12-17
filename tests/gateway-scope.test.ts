import assert from "node:assert";
import { describe, expect, it } from "vitest";

import { PendingGatewayClient } from "@/clients/gateway";
import { FixtureGatewayClient } from "@/clients/gateway-fixture";
import { resolveTenantScope, resolveTenantSiteScope } from "@/server/gateway-scope";
import {
  type GatewayClient,
  GatewayPendingError,
  type GatewayMembership,
  GATEWAY_PENDING_REASON,
} from "@/types/gateway";

const actor = "op-1";
const memberships: readonly GatewayMembership[] = [
  { partitionId: "part-a", tenantUuid: "tenant-a", siteUuids: ["site-1", "site-2"] },
  { partitionId: "part-b", tenantUuid: "tenant-b", siteUuids: ["site-3"] },
];

const fixture = new FixtureGatewayClient({
  claims: { [actor]: { subject: actor, capabilities: ["lead-operator"] } },
  memberships: { [actor]: memberships },
});

describe("resolveTenantSiteScope", () => {
  it("authorizes a partition and site returned by the membership read", async () => {
    const result = await resolveTenantSiteScope({
      client: fixture,
      actor,
      requested: { partitionId: "part-a", siteUuid: "site-2" },
    });
    expect(result).toEqual({
      status: "authorized",
      partitionId: "part-a",
      tenantUuid: "tenant-a",
      siteUuid: "site-2",
      capabilities: ["lead-operator"],
    });
  });

  it("rejects a browser-selected partition outside the membership read", async () => {
    const result = await resolveTenantSiteScope({
      client: fixture,
      actor,
      requested: { partitionId: "evil-part", siteUuid: "site-1" },
    });
    assert(result.status === "no-scope");
    expect(result.reason).toContain("evil-part");
    // No scope rides along and nothing looks like authorized-but-empty data.
    expect("partitionId" in result).toBe(false);
    expect("capabilities" in result).toBe(false);
  });

  it("rejects a site outside the requested partition's membership", async () => {
    const result = await resolveTenantSiteScope({
      client: fixture,
      actor,
      requested: { partitionId: "part-a", siteUuid: "site-3" },
    });
    assert(result.status === "no-scope");
    expect(result.reason).toContain("site-3");
    expect("siteUuid" in result).toBe(false);
  });

  it("yields no scope for a principal with no memberships", async () => {
    const empty = new FixtureGatewayClient({ claims: {}, memberships: {} });
    const result = await resolveTenantSiteScope({
      client: empty,
      actor: "stranger",
      requested: { partitionId: "part-a", siteUuid: "site-1" },
    });
    expect(result.status).toBe("no-scope");
  });

  it("yields no scope when the claims do not identify the actor", async () => {
    const spoofed = new FixtureGatewayClient({
      claims: { [actor]: { subject: "someone-else", capabilities: ["admin"] } },
      memberships: { [actor]: memberships },
    });
    const result = await resolveTenantSiteScope({
      client: spoofed,
      actor,
      requested: { partitionId: "part-a", siteUuid: "site-1" },
    });
    expect(result.status).toBe("no-scope");
  });

  it("stays pending instead of authorizing when the gateway contract is unconfirmed", async () => {
    const pending: GatewayClient = new PendingGatewayClient();
    const result = await resolveTenantSiteScope({
      client: pending,
      actor,
      requested: { partitionId: "part-a", siteUuid: "site-1" },
    });
    assert(result.status === "pending-gateway-confirmation");
    expect(result.reason).toBe(GATEWAY_PENDING_REASON);
  });

  it("resolves the pending marker to the pending outcome, never a scope", async () => {
    const broken: GatewayClient = {
      async listMemberships() {
        throw new GatewayPendingError("gateway unreachable");
      },
      async readPrincipalClaims() {
        throw new Error("unreferenced");
      },
    };
    const result = await resolveTenantSiteScope({
      client: broken,
      actor,
      requested: { partitionId: "part-a", siteUuid: "site-1" },
    });
    expect(result.status).toBe("pending-gateway-confirmation");
    expect("siteUuid" in result).toBe(false);
  });
  it("reaches the pending outcome when only the claims read is pending", async () => {
    const claimsPending: GatewayClient = {
      listMemberships: () => Promise.resolve(memberships),
      readPrincipalClaims: async () => {
        throw new GatewayPendingError();
      },
    };
    const result = await resolveTenantSiteScope({
      client: claimsPending,
      actor,
      requested: { partitionId: "part-a", siteUuid: "site-1" },
    });
    expect(result.status).toBe("pending-gateway-confirmation");
    expect("siteUuid" in result).toBe(false);
  });

  it("propagates client failures that are not the pending marker", async () => {
    const unreachable: GatewayClient = {
      listMemberships() {
        return Promise.reject(new Error("connection refused"));
      },
      readPrincipalClaims() {
        return Promise.reject(new Error("unreferenced"));
      },
    };
    await expect(
      resolveTenantSiteScope({
        client: unreachable,
        actor,
        requested: { partitionId: "part-a", siteUuid: "site-1" },
      }),
    ).rejects.toThrow("connection refused");
  });
});

describe("resolveTenantScope", () => {
  it("authorizes the first site the partition's membership records", async () => {
    const result = await resolveTenantScope({ client: fixture, actor, partitionId: "part-a" });
    expect(result).toEqual({
      status: "authorized",
      partitionId: "part-a",
      tenantUuid: "tenant-a",
      siteUuid: "site-1",
      capabilities: ["lead-operator"],
    });
  });

  it("yields no site for a partition whose membership records none, and no scope", async () => {
    const siteless = new FixtureGatewayClient({
      claims: { [actor]: { subject: actor, capabilities: ["lead-operator"] } },
      memberships: { [actor]: [{ partitionId: "part-c", tenantUuid: "tenant-c", siteUuids: [] }] },
    });
    const result = await resolveTenantScope({ client: siteless, actor, partitionId: "part-c" });
    assert(result.status === "no-site");
    expect(result.reason).toContain("part-c");
    expect("siteUuid" in result).toBe(false);
  });

  it("rejects a partition outside the membership read", async () => {
    const result = await resolveTenantScope({ client: fixture, actor, partitionId: "evil-part" });
    assert(result.status === "no-scope");
    expect(result.reason).toContain("evil-part");
  });

  it("stays pending instead of authorizing when the gateway contract is unconfirmed", async () => {
    const result = await resolveTenantScope({
      client: new PendingGatewayClient(),
      actor,
      partitionId: "part-a",
    });
    assert(result.status === "pending-gateway-confirmation");
    expect("siteUuid" in result).toBe(false);
  });
});
