/**
 * L1 — pure mapping from typed engine read outcomes to per-screen
 * availability (plan §4.2 nine states; kickoff §5 mapping rules).
 *
 * The kind of outcome alone determines the state code, so the invariants
 * hold once: `empty` only from an authorized read that succeeded and
 * matched nothing, permission failure distinct from transport failure, a
 * NOT-READY siteReadiness (open gates) maps to `blocked` with the gate
 * name in the detail, and successful content stays unmapped so the screen
 * renders its data.
 */

import { type Availability, type AvailabilityCode } from "@/types/availability";
import {
  engineErrorTrigger,
  screenAvailability,
  type AvailabilityScreen,
  type AvailabilityTrigger,
} from "@/lib/availability-mapping";

/**
 * Server-classified result of one engine read operation (src/server).
 * `pending` means the transport seam itself is not wired yet (the
 * EngineTransportPendingError marker): the screen shows its pending state,
 * never a transport failure and never content.
 */
export type EngineReadOutcome<T> =
  | { status: "content"; data: T }
  | { status: "empty" }
  | { status: "pending"; reason: string }
  | { status: "unavailable"; reason: string }
  | { status: "engine-error"; code: string; message: string };

/** What a feature read hands its renderer/test: content, optional state. */
export type FeatureRead<T> = { availability: Availability | null; data: T | null };

/** Maps one classified read outcome to the screen's availability, or null. */
export function engineOutcomeAvailability<T>(
  screen: AvailabilityScreen,
  outcome: EngineReadOutcome<T>,
): Availability | null {
  if (outcome.status === "content") return null;
  if (outcome.status === "pending") {
    return screenAvailability(screen, { kind: "gateway-confirmation-pending" });
  }
  if (outcome.status === "empty") {
    return screenAvailability(screen, { kind: "authorized-read-empty" });
  }
  if (outcome.status === "unavailable") {
    return screenAvailability(screen, {
      kind: "transport-unavailable",
      reason: outcome.reason,
    });
  }
  const trigger: AvailabilityTrigger = engineErrorTrigger(outcome.code);
  if (trigger.kind === "engine-failed") {
    return screenAvailability(screen, {
      kind: "engine-failed",
      code: outcome.code,
      reason: outcome.message,
    });
  }
  return screenAvailability(screen, trigger);
}

/**
 * NOT-READY readiness → blocked, naming each open gate and its owner
 * (plan §5.1: a green connection indicator is not proof of certification;
 * the certifying owner is the Marketing Engine).
 */
export const LEAD_INTAKE_GATE_OWNER = "Marketing Engine (certification owner)";

export function gateOpenAvailability(
  screen: AvailabilityScreen,
  openGates: readonly string[],
): Availability | null {
  if (openGates.length === 0) return null;
  return screenAvailability(screen, {
    kind: "gates-open",
    gates: openGates.map((gate) => ({ gate, owner: LEAD_INTAKE_GATE_OWNER })),
  });
}

/**
 * Renders optional list fields honestly: `null` on the surface means "not
 * recorded", never an empty list and never zero (plan §5.1).
 */
export function recordedList(values: readonly string[] | null): {
  recorded: boolean;
  values: readonly string[];
} {
  return values === null ? { recorded: false, values: [] } : { recorded: true, values };
}

/** Same honesty rule for recorded JSON values (EngineJson string fields). */
export function recordedJson(raw: string | null): { recorded: boolean; raw: string | null } {
  return raw === null ? { recorded: false, raw: null } : { recorded: true, raw };
}

/**
 * Combines partial-read availabilities for a composed view: the most
 * severe state wins (blocked over permission denial over transport failure
 * and so on), so a named gate is never overwritten by a lesser state.
 */
const AVAILABILITY_SEVERITY: Record<AvailabilityCode, number> = {
  loading: 0,
  empty: 0,
  "not-connected": 1,
  stale: 3,
  "pending-reconciliation": 4,
  failed: 5,
  "not-available": 6,
  "permission-denied": 7,
  blocked: 8,
};

export function combineAvailabilities(
  values: ReadonlyArray<Availability | null>,
): Availability | null {
  let best: Availability | null = null;
  for (const value of values) {
    if (value === null) continue;
    if (best === null || AVAILABILITY_SEVERITY[value.code] > AVAILABILITY_SEVERITY[best.code]) {
      best = value;
    }
  }
  return best;
}
