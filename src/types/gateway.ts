/**
 * L1 — gateway contract shapes used by the workbench client boundary.
 *
 * Memberships, claims and capabilities are what kickoff §4.5 items 2-3 ask
 * the gateway to confirm; until those confirmations land these types name
 * the workbench's own derivation vocabulary, not a wire format. No field
 * here claims to be the gateway's confirmed schema.
 */

export type GatewayActorId = string;

export type GatewayClaims = {
  /** The identity the gateway says the claims belong to. */
  subject: string | null;
  /** Capability names the plan §2 roles resolve to once mapping is confirmed. */
  capabilities: readonly string[];
};

export type GatewayMembership = {
  /** Part-Id of an authorized partition (kickoff §4.5 item 3, unconfirmed). */
  partitionId: string;
  tenantUuid: string;
  /** Sites inside the partition the principal may act on (unconfirmed). */
  siteUuids: readonly string[];
};

/**
 * One partition membership a validated session carries (W-00 session
 * validation). Same shape as {@link GatewayMembership} so a validated
 * session can stand in for the membership read; the wire shape behind it is
 * unconfirmed (kickoff §4.5 item 3).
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
 * for "authorized but nothing there".
 */
export type ScopeResolution =
  | AuthorizedScope
  | { status: "no-scope"; reason: string }
  | { status: "pending-gateway-confirmation"; reason: string };
/**
 * GatewayClient boundary. Lives in L1 because the lint zones forbid L2
 * peer imports: the server-only scope resolver consumes this port while
 * implementations (PendingGatewayClient, fixtures, the future real client)
 * stay in src/clients. Every method names the open Phase-0 confirmation
 * (kickoff §4.5) it blocks on; no endpoint or wire shape is invented here.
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
