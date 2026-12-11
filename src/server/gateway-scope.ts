import "server-only";

/**
 * L2, server-only — tenant/site scope derivation (plan §6; kickoff §4.3).
 *
 * The authorized scope comes only from a gateway client membership read made
 * server-side. The browser-selected partition/site is an untrusted request:
 * if it is not inside the membership the result is the explicit `no-scope`
 * status, never error-shaped empty data and never an authorized scope.
 */

import { GatewayPendingError, type GatewayClient } from "@/types/gateway";

import type {
  GatewayActorId,
  RequestedSiteScope,
  ScopeResolution,
} from "@/types/gateway";

export async function resolveTenantSiteScope(input: {
  client: GatewayClient;
  actor: GatewayActorId;
  requested: RequestedSiteScope;
}): Promise<ScopeResolution> {
  let memberships;
  try {
    memberships = await input.client.listMemberships(input.actor);
  } catch (error) {
    if (error instanceof GatewayPendingError) {
      return { status: "pending-gateway-confirmation", reason: error.message };
    }
    throw error;
  }

  const entry = memberships.find(
    (membership) => membership.partitionId === input.requested.partitionId,
  );
  if (!entry) {
    return {
      status: "no-scope",
      reason: `Requested partition ${input.requested.partitionId} is not in the membership read for this principal.`,
    };
  }
  if (!entry.siteUuids.includes(input.requested.siteUuid)) {
    return {
      status: "no-scope",
      reason: `Requested site ${input.requested.siteUuid} is not in the membership read for partition ${entry.partitionId}.`,
    };
  }

  let claims;
  try {
    claims = await input.client.readPrincipalClaims(input.actor);
  } catch (error) {
    if (error instanceof GatewayPendingError) {
      return { status: "pending-gateway-confirmation", reason: error.message };
    }
    throw error;
  }

  if (claims.subject === null || claims.subject !== input.actor) {
    return {
      status: "no-scope",
      reason: `Gateway claims do not identify the requesting actor ${input.actor}.`,
    };
  }

  return {
    status: "authorized",
    partitionId: entry.partitionId,
    tenantUuid: entry.tenantUuid,
    siteUuid: input.requested.siteUuid,
    capabilities: claims.capabilities,
  };
}
