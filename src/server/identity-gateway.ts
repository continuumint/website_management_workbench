import "server-only";

import { GatewayPendingError, type GatewayClaims, type GatewayClient, type GatewayMembership } from "@/types/gateway";
import { activeTenants, me, type IdentityFailure } from "@/server/identity";
import { signedInCall } from "@/server/session";

/** One platform role code is one capability once it carries the `cap:` prefix. */
const CAPABILITY_PREFIX = "cap:";
const MEMBERSHIP_PAGE = { limit: 200, offset: 0 };

/**
 * L2, server-only — the live {@link GatewayClient} over the identity project
 * (GW-C2 claims and capabilities, GW-C3 membership enumeration).
 *
 * The session's access token names the principal and the selected tenant is
 * the Part-Id of every call. `me` answers the account and its platform role
 * codes; `activeTenants` answers the partitions it is a member of. The sites
 * of a partition stay empty here until the engine's sites contract lands.
 *
 * A refused identity answer leaves the principal's claims or memberships
 * unknown, so it raises the pending marker and never an empty result; an
 * identity route that does not answer is an ordinary failure.
 */
export class IdentityGatewayClient implements GatewayClient {
  constructor(
    private readonly accessToken: string,
    private readonly partId: string | null,
  ) {}

  async readPrincipalClaims(): Promise<GatewayClaims> {
    const caller = await me(this.accessToken, this.partId);
    if (!caller.ok) throw failure(caller.failure, "me", "claims and capabilities");
    return {
      subject: caller.value.id,
      capabilities: caller.value.roles.map((role) => `${CAPABILITY_PREFIX}${role}`),
    };
  }

  async listMemberships(): Promise<readonly GatewayMembership[]> {
    const tenants = await activeTenants(this.accessToken, this.partId, MEMBERSHIP_PAGE);
    if (!tenants.ok) throw failure(tenants.failure, "activeTenants", "partition memberships");
    return tenants.value.items.map((tenant) => ({
      partitionId: tenant.id,
      tenantUuid: tenant.id,
      siteUuids: [],
    }));
  }
}

function failure(kind: IdentityFailure, query: string, missing: string): Error {
  if (kind === "unreachable") {
    return new Error(`The identity service did not answer the ${query} query, so the ${missing} of this principal could not be read.`);
  }
  return new GatewayPendingError(
    `The identity service refused the ${query} query for this session, so the ${missing} of this principal are unknown.`,
  );
}

/** The live client of the signed-in session and its chosen tenant; null without a session. */
export async function signedInGatewayClient(): Promise<IdentityGatewayClient | null> {
  const call = await signedInCall();
  return call === null ? null : new IdentityGatewayClient(call.accessToken, call.tenant);
}
