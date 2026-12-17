import "server-only";

import { GatewayPendingError, type GatewayClaims, type GatewayClient, type GatewayMembership } from "@/types/gateway";
import type { SiteListQueryResult } from "@/gql/documents";
import type { TransportResult } from "@/types/engine-transport";
import { activeTenants, me, type IdentityFailure } from "@/server/identity";
import { engineUrl } from "@/server/engine";
import { LiveEngineReadTransport } from "@/server/live-engine-transport";
import { signedInCall } from "@/server/session";

/** One platform role code is one capability once it carries the `cap:` prefix. */
const CAPABILITY_PREFIX = "cap:";
const MEMBERSHIP_PAGE = { limit: 200, offset: 0 };
/** One page of up to 200 sites: a partition's whole list in this phase. */
const SITE_PAGE = { pageNumber: 1, limit: 200 };

/**
 * L2, server-only — the live {@link GatewayClient} over the identity project
 * (GW-C2 claims and capabilities, GW-C3 membership enumeration) and the
 * engine's site list.
 *
 * The session's access token names the principal and the selected tenant is
 * the Part-Id of every call. `me` answers the account and its platform role
 * codes; `activeTenants` answers the partitions it is a member of. The sites
 * of the selected partition come from the engine's `siteList` read, sent
 * with the same token and Part-Id, and are recorded on that partition's
 * membership; the engine read is scoped to the selected partition, so the
 * other memberships record no site.
 *
 * A refused identity or engine answer leaves the principal's claims,
 * memberships or the partition's sites unknown, so it raises the pending
 * marker and never an empty result; a route that does not answer is an
 * ordinary failure. An engine answer that lists no site is a partition
 * without sites, the empty site list.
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
    if (this.partId === null) {
      throw new Error(
        "The session has no selected tenant, so there is no Part-Id to read the sites within; choose a tenant first.",
      );
    }
    const tenants = await activeTenants(this.accessToken, this.partId, MEMBERSHIP_PAGE);
    if (!tenants.ok) throw failure(tenants.failure, "activeTenants", "partition memberships");
    const siteUuids = await partitionSites(this.accessToken, this.partId);
    return tenants.value.items.map((tenant) => ({
      partitionId: tenant.id,
      tenantUuid: tenant.id,
      siteUuids: tenant.id === this.partId ? siteUuids : [],
    }));
  }
}

/**
 * The sites of one partition as the engine's `siteList` read records them.
 * A refused answer raises the pending marker and an engine that does not
 * answer is an ordinary failure, so neither can pass as a partition without
 * sites; an answer that lists no site is the empty site list.
 */
async function partitionSites(accessToken: string, partId: string): Promise<readonly string[]> {
  const transport = new LiveEngineReadTransport({ url: engineUrl(), accessToken, partId });
  let answer: TransportResult<SiteListQueryResult>;
  try {
    answer = await transport.readSiteList(SITE_PAGE);
  } catch (error) {
    throw new Error(
      `The engine did not answer the siteList query for partition ${partId}, so its sites could not be read: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
  if (answer.error !== null) {
    throw new GatewayPendingError(
      `The engine refused the siteList query for partition ${partId} (${answer.error.code}: ${answer.error.message}), so the sites of this partition are unknown.`,
    );
  }
  const rows = answer.payload?.siteList?.siteList ?? [];
  return rows.flatMap((site) => (site.siteUuid === null ? [] : [site.siteUuid]));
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
