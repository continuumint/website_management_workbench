/**
 * L2 — the pending {@link GatewayClient} alternative (src/types/gateway.ts).
 *
 * The live client is `IdentityGatewayClient` in src/server/identity-gateway.ts,
 * which reads the identity project for the signed-in session. This module
 * never fetches: its client is the test alternative and the fallback that
 * keeps every call pending where no live client can be built.
 */

import {
  type GatewayClaims,
  type GatewayMembership,
  GATEWAY_PENDING_REASON,
  GatewayPendingError,
  type GatewayClient,
} from "@/types/gateway";

/**
 * Yields no membership and no claims: every call fails loudly with a pending
 * reason, so no code path can read its output as authorization.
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
