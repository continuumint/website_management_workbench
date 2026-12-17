/**
 * L1 — gateway contract shapes used by the workbench client boundary.
 *
 * Memberships, claims and capabilities are what kickoff §4.5 items 2-3 asked
 * the gateway to confirm (GW-C2, GW-C3). The identity project answers both
 * for a signed-in session; `IdentityGatewayClient` (src/server) is the only
 * module that knows that wire shape, and these types name what it derives:
 * the subject is the account id, a capability is `cap:` plus one role code,
 * a membership is one authorized tenant partition.
 */

export type GatewayActorId = string;

export type GatewayClaims = {
  /** The identity the gateway says the claims belong to. */
  subject: string | null;
  /** One `cap:` capability per platform role code the account holds. */
  capabilities: readonly string[];
};

export type GatewayMembership = {
  /** Part-Id of an authorized partition (kickoff §4.5 item 3). */
  partitionId: string;
  tenantUuid: string;
  /** Sites inside the partition the principal may act on; empty until the engine's sites contract lands. */
  siteUuids: readonly string[];
};

/**
 * One partition membership a validated session carries (W-00 session
 * validation). Same shape as {@link GatewayMembership} so a validated
 * session can stand in for the membership read.
 */
export type ScopeRef = {
  partitionId: string;
  tenantUuid: string;
  siteUuids: readonly string[];
};

/** A partition/site pair the browser selected. Never authority on its own. */
export type RequestedSiteScope = {
  partitionId: string;
  siteUuid: string;
};

export type AuthorizedScope = {
  status: "authorized";
  partitionId: string;
  tenantUuid: string;
  siteUuid: string;
  capabilities: readonly string[];
};

/**
 * Scope derivation outcome. `no-scope` is its own status, never a
 * zero-row/empty-data shape, so callers cannot mistake "outside membership"
 * for "authorized but nothing there". `no-site`: the partition is inside the
 * membership but records no site, so nothing can be scoped to one.
 */
export type ScopeResolution =
  | AuthorizedScope
  | { status: "no-scope"; reason: string }
  | { status: "no-site"; reason: string }
  | { status: "pending-gateway-confirmation"; reason: string };
/**
 * GatewayClient boundary. Lives in L1 because the lint zones forbid L2
 * peer imports: the server-only scope resolver consumes this port while the
 * implementations stay apart — the live identity client in src/server, the
 * pending and fixture alternatives in src/clients. Every method names the
 * Phase-0 confirmation (kickoff §4.5) it answers; no endpoint or wire shape
 * is invented here.
 */

export const GATEWAY_CONFIRMATION_IDS = {
  claimsAndCapabilities: "GW-C2 (kickoff §4.5 item 2: claims and capability mapping)",
  membershipEnumeration: "GW-C3 (kickoff §4.5 item 3: membership enumeration)",
  errorContract: "GW-C5 (kickoff §4.5 item 5: error contract)",
} as const;

export const GATEWAY_PENDING_REASON =
  "Gateway contract is pending Phase-0 confirmation (kickoff §4.5 items 2-3): claims/capability mapping and membership enumeration are unconfirmed.";

export class GatewayPendingError extends Error {
  constructor(reason: string = GATEWAY_PENDING_REASON) {
    super(reason);
    this.name = "GatewayPendingError";
  }
}

export interface GatewayClient {
  /**
   * Claims and capabilities for a principal.
   *
   * @see GATEWAY_CONFIRMATION_IDS.claimsAndCapabilities
   */
  readPrincipalClaims(actor: GatewayActorId): Promise<GatewayClaims>;

  /**
   * Enumerates the principal's authorized partition memberships.
   *
   * @see GATEWAY_CONFIRMATION_IDS.membershipEnumeration
   */
  listMemberships(actor: GatewayActorId): Promise<readonly GatewayMembership[]>;
}
