import "server-only";

/**
 * L2, server-only — the engine read dispatch seam (plan §3; W-01).
 *
 * Feature read functions (L4) accept a resolved {@link AuthorizedScope} and
 * an {@link EngineReadTransport} port and run every engine read through
 * this classifier. No transport is wired in application code
 * (src/types/engine-transport.ts): this module never fetches and never
 * constructs a transport; tests pass fictional fixture transports.
 *
 * Classification rules (kickoff §5):
 *  - the EngineTransportPendingError marker (seam not wired) is `pending`,
 *    the screen's gateway-confirmation-pending state, never a failure;
 *  - any other transport rejection is `unavailable` (not-available), never
 *    a count and never `empty`;
 *  - a structured payload-level error (data.<field>.error, GW-C5) is
 *    `engine-error` with its machine code;
 *  - a payload of `null` with no error is an authorized read that matched
 *    nothing → `empty`;
 *  - any other payload is `content`.
 */

import {
  EngineTransportPendingError,
  type EngineReadTransport,
  type TransportResult,
} from "@/types/engine-transport";
import type { EngineReadOutcome } from "@/lib/read-outcome";

function transportFailureReason(error: unknown): string {
  if (error instanceof Error && error.message !== "") {
    return `The engine transport raised: ${error.message}`;
  }
  return "The engine transport raised an unknown failure.";
}

export async function readEngineOperation<R>(
  invoke: () => Promise<TransportResult<R>>,
): Promise<EngineReadOutcome<R>> {
  let result: TransportResult<R>;
  try {
    result = await invoke();
  } catch (error) {
    if (error instanceof EngineTransportPendingError) {
      return { status: "pending", reason: error.message };
    }
    return { status: "unavailable", reason: transportFailureReason(error) };
  }
  if (result.error) {
    return { status: "engine-error", code: result.error.code, message: result.error.message };
  }
  if (result.payload === null) {
    // Documented contract: an authorized read with no error and a null
    // payload matched nothing. `empty` is reachable only through here.
    return { status: "empty" };
  }
  return { status: "content", data: result.payload };
}

export type { EngineReadTransport };
