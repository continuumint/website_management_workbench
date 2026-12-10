/**
 * L1 — the nine availability states of plan §4.2.
 *
 * The label ships with the state: text is never inferred from colour, and
 * every rendered state carries a detail string in operator-facing wording
 * (plan §10). Mapping rules from docs/ANALYSIS_AND_KICKOFF.md §5:
 * transport failures map to `not-available` (never to zero or `empty`),
 * permission failures map to `permission-denied`, and `empty` may only be
 * produced after a successful authorized read.
 */

export const AVAILABILITY_CODES = [
  "not-connected",
  "not-available",
  "loading",
  "empty",
  "stale",
  "permission-denied",
  "failed",
  "blocked",
  "pending-reconciliation",
] as const;

export type AvailabilityCode = (typeof AVAILABILITY_CODES)[number];

export const AVAILABILITY_LABELS: Record<AvailabilityCode, string> = {
  "not-connected": "not connected",
  "not-available": "not available",
  loading: "loading",
  empty: "empty",
  stale: "stale",
  "permission-denied": "permission denied",
  failed: "failed",
  blocked: "blocked",
  "pending-reconciliation": "pending reconciliation",
};

export type Availability = {
  code: AvailabilityCode;
  /** Why the screen is in this state; `blocked` names the gate and its owner. */
  detail: string;
};
