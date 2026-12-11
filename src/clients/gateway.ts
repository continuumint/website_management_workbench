/**
 * L2 — gateway client implementations for the {@link GatewayClient} port
 * (src/types/gateway.ts). Sign-in/token operations (§4.5 item 1) stay out
 * until the session cookie model lands; no endpoint or wire shape is
 * invented here, and this module never fetches.
 */

import {
  type GatewayClaims,
  type GatewayMembership,
  GATEWAY_PENDING_REASON,
  GatewayPendingError,
  type GatewayClient,
} from "@/types/gateway";

/**
 * The client wired until the Phase-0 confirmations land. It yields no
 * membership and no claims: every call fails loudly with a pending reason,
 * so no code path can read its output as authorization.
 */
export class PendingGatewayClient implements GatewayClient {
  async readPrincipalClaims(): Promise<GatewayClaims> {
    throw new GatewayPendingError();
  }

  async listMemberships(): Promise<readonly GatewayMembership[]> {
    throw new GatewayPendingError();
  }
}

export { GATEWAY_PENDING_REASON };
