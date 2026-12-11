/**
 * L2 — fictional fixture gateway data for tests and local stories only
 * (plan §10: fixtures are labeled fictional). Never a production client and
 * never proof of live gateway behavior; the real client waits on the §4.5
 * confirmations.
 */

import type {
  GatewayActorId,
  GatewayClaims,
  GatewayMembership,
} from "@/types/gateway";

import type { GatewayClient } from "@/types/gateway";

export type FixtureGatewayData = {
  claims: Readonly<Record<GatewayActorId, GatewayClaims>>;
  memberships: Readonly<Record<GatewayActorId, readonly GatewayMembership[]>>;
};

export class FixtureGatewayClient implements GatewayClient {
  private readonly data: FixtureGatewayData;

  constructor(data: FixtureGatewayData) {
    this.data = data;
  }

  async readPrincipalClaims(actor: GatewayActorId): Promise<GatewayClaims> {
    const claims = this.data.claims[actor];
    if (!claims) throw new Error(`Fixture gateway has no claims for actor ${actor}`);
    return claims;
  }

  async listMemberships(actor: GatewayActorId): Promise<readonly GatewayMembership[]> {
    return this.data.memberships[actor] ?? [];
  }
}
