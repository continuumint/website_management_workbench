import "server-only";

/**
 * L2, server-only — tenant/site scope derivation (plan §6; kickoff §4.3).
 *
 * The authorized scope comes only from a gateway client membership read made
 * server-side. The browser-selected partition/site is an untrusted request:
 * if it is not inside the membership the result is the explicit `no-scope`
 * status, never error-shaped empty data and never an authorized scope. A
 * partition whose membership records no site yields `no-site`: nothing is
 * scoped to a site and no site is invented for it.
 */

import type {
  GatewayActorId,
  GatewayClaims,
  GatewayClient,
  GatewayMembership,
  RequestedSiteScope,
  ScopeResolution,
} from "@/types/gateway";
import { GatewayPendingError } from "@/types/gateway";
import { IdentityGatewayClient } from "@/server/identity-gateway";
import { NO_SESSION_REASON, type Session, signedInCall } from "@/server/session";

type Pending = { status: "pending-gateway-confirmation"; reason: string };
type Answer<T> = { status: "answered"; value: T } | Pending;

/** One gateway read: the pending marker is its own outcome, any other failure propagates. */
async function gatewayRead<T>(read: () => Promise<T>): Promise<Answer<T>> {
  try {
    return { status: "answered", value: await read() };
  } catch (error) {
    if (error instanceof GatewayPendingError) {
      return { status: "pending-gateway-confirmation", reason: error.message };
    }
    throw error;
  }
}

async function membershipOf(
  client: GatewayClient,
  actor: GatewayActorId,
  partitionId: string,
): Promise<Answer<GatewayMembership | null>> {
  const memberships = await gatewayRead(() => client.listMemberships(actor));
  if (memberships.status === "pending-gateway-confirmation") return memberships;
  return {
    status: "answered",
    value: memberships.value.find((membership) => membership.partitionId === partitionId) ?? null,
  };
}

/** The authorized scope of one membership entry and site, once the claims identify the actor. */
async function authorizedScope(
  input: { client: GatewayClient; actor: GatewayActorId },
  entry: GatewayMembership,
  siteUuid: string,
): Promise<ScopeResolution> {
  const claims: Answer<GatewayClaims> = await gatewayRead(() =>
    input.client.readPrincipalClaims(input.actor),
  );
  if (claims.status === "pending-gateway-confirmation") return claims;
  if (claims.value.subject === null || claims.value.subject !== input.actor) {
    return {
      status: "no-scope",
      reason: `Gateway claims do not identify the requesting actor ${input.actor}.`,
    };
  }
  return {
    status: "authorized",
    partitionId: entry.partitionId,
    tenantUuid: entry.tenantUuid,
    siteUuid,
    capabilities: claims.value.capabilities,
  };
}

export async function resolveTenantSiteScope(input: {
  client: GatewayClient;
  actor: GatewayActorId;
  requested: RequestedSiteScope;
}): Promise<ScopeResolution> {
  const entry = await membershipOf(input.client, input.actor, input.requested.partitionId);
  if (entry.status === "pending-gateway-confirmation") return entry;
  if (entry.value === null) {
    return {
      status: "no-scope",
      reason: `Requested partition ${input.requested.partitionId} is not in the membership read for this principal.`,
    };
  }
  if (!entry.value.siteUuids.includes(input.requested.siteUuid)) {
    return {
      status: "no-scope",
      reason: `Requested site ${input.requested.siteUuid} is not in the membership read for partition ${entry.value.partitionId}.`,
    };
  }
  return authorizedScope(input, entry.value, input.requested.siteUuid);
}

/**
 * The scope of a partition for a screen without a site picker: the first
 * site its membership records. The partition and site come from the same
 * membership read, so a partition outside it is `no-scope` and one without a
 * recorded site is `no-site`.
 */
export async function resolveTenantScope(input: {
  client: GatewayClient;
  actor: GatewayActorId;
  partitionId: string;
}): Promise<ScopeResolution> {
  const entry = await membershipOf(input.client, input.actor, input.partitionId);
  if (entry.status === "pending-gateway-confirmation") return entry;
  if (entry.value === null) {
    return {
      status: "no-scope",
      reason: `Partition ${input.partitionId} is not in the membership read for this principal.`,
    };
  }
  const siteUuid = entry.value.siteUuids[0];
  if (siteUuid === undefined) {
    return {
      status: "no-site",
      reason: `No site is recorded for tenant ${input.partitionId} in the membership read, so no engine read can be scoped to a site.`,
    };
  }
  return authorizedScope(input, entry.value, siteUuid);
}

type SignedInSession = Extract<Session, { status: "signed-in" }>;

/** The session's scope resolution: the gateway outcomes, no session or tenant to resolve for, or an identity route that did not answer. */
export type SessionScopeResolution =
  | ScopeResolution
  | { status: "no-session"; reason: string }
  | { status: "no-tenant"; reason: string }
  | { status: "unavailable"; reason: string };

/**
 * The scope of the signed-in session's selected tenant, resolved through the
 * live identity gateway: the first site its membership records.
 */
export async function resolveSessionScope(
  session: SignedInSession,
): Promise<SessionScopeResolution> {
  const call = await signedInCall();
  if (call === null) return { status: "no-session", reason: NO_SESSION_REASON };
  if (call.tenant === null) {
    return {
      status: "no-tenant",
      reason: "The session has no selected tenant, so there is no partition to read within; choose a tenant on the scope page.",
    };
  }
  try {
    return await resolveTenantScope({
      client: new IdentityGatewayClient(call.accessToken, call.tenant),
      actor: session.subject,
      partitionId: call.tenant,
    });
  } catch (error) {
    return {
      status: "unavailable",
      reason:
        error instanceof Error && error.message !== ""
          ? error.message
          : "The identity service did not answer, so the scope of this session could not be read.",
    };
  }
}
