import { describe, expect, it } from "vitest";

import {
  GATEWAY_CONFIRMATION_IDS,
  GatewayPendingError,
  type GatewayClient,
  type GatewayClaims,
  type GatewayMembership,
} from "@/types/gateway";
import { PendingGatewayClient } from "@/clients/gateway";
import { FixtureGatewayClient } from "@/clients/gateway-fixture";

const claims: Record<string, GatewayClaims> = {
  "op-1": { subject: "op-1", capabilities: ["lead-operator", "viewer"] },
};

const memberships: Record<string, readonly GatewayMembership[]> = {
  "op-1": [
    { partitionId: "part-a", tenantUuid: "tenant-a", siteUuids: ["site-1", "site-2"] },
    { partitionId: "part-b", tenantUuid: "tenant-b", siteUuids: ["site-3"] },
  ],
};

describe("GatewayClient confirmations", () => {
  it("annotates each method's open Phase-0 confirmation", () => {
    expect(GATEWAY_CONFIRMATION_IDS.claimsAndCapabilities).toContain("§4.5 item 2");
    expect(GATEWAY_CONFIRMATION_IDS.membershipEnumeration).toContain("§4.5 item 3");
    expect(GATEWAY_CONFIRMATION_IDS.errorContract).toContain("§4.5 item 5");
  });

  it("PendingGatewayClient never yields membership or claims", async () => {
    const client: GatewayClient = new PendingGatewayClient();
    const memberships = await client.listMemberships("op-1").then(
      () => "membership observed",
      () => "membership rejected",
    );
    const claims = await client.readPrincipalClaims("op-1").then(
      () => "claims observed",
      () => "claims rejected",
    );
    expect(memberships).not.toBe("membership observed");
    expect(claims).not.toBe("claims observed");
    await expect(client.listMemberships("op-1")).rejects.toBeInstanceOf(GatewayPendingError);
    await expect(client.readPrincipalClaims("op-1")).rejects.toBeInstanceOf(GatewayPendingError);
    await expect(client.listMemberships("op-1")).rejects.toThrow(/pending Phase-0 confirmation/i);
  });
});

describe("FixtureGatewayClient", () => {
  const client = new FixtureGatewayClient({ claims, memberships });

  it("enumerates the principal's memberships", async () => {
    const result = await client.listMemberships("op-1");
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      partitionId: "part-a",
      tenantUuid: "tenant-a",
      siteUuids: ["site-1", "site-2"],
    });
  });

  it("returns no membership for an unknown principal", async () => {
    await expect(client.listMemberships("stranger")).resolves.toEqual([]);
  });

  it("returns the principal's claims and capabilities", async () => {
    await expect(client.readPrincipalClaims("op-1")).resolves.toEqual(claims["op-1"]);
  });
});
