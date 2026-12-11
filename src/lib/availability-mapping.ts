/**
 * L1 — per-screen availability mapping rules (plan §4.2 nine states; kickoff
 * §5 mapping rules).
 *
 * A read-path outcome is typed as an {@link AvailabilityTrigger}; each screen
 * table lists the triggers it can produce with operator-facing detail text.
 * The trigger kind alone determines the state code, so invariants hold once:
 * `empty` comes only from `authorized-read-empty` (a successful authorized
 * read returning no rows), `permission-denied` is distinct from `failed`,
 * transport failure is `not-available` and never a count or `empty`, and
 * `not-connected` names the missing Marketing mapping. An unmatched screen /
 * trigger pair returns null so the screen renders its content instead of
 * inventing a state.
 */

import { type Availability, type AvailabilityCode } from "@/types/availability";

export const AVAILABILITY_SCREENS = [
  "sign-in-scope",
  "overview",
  "sites-assistant",
  "leads",
  "connections",
  "content",
  "release",
  "locales",
  "measurement",
  "performance",
  "social",
] as const;

export type AvailabilityScreen = (typeof AVAILABILITY_SCREENS)[number];

export type AvailabilityTriggerKind =
  | "read-in-flight"
  | "transport-unavailable"
  | "engine-denied"
  | "engine-conflict"
  | "engine-reconciliation"
  | "engine-failed"
  | "stale-read"
  | "authorized-read-empty"
  | "authorized-read-content"
  | "gates-open"
  | "marketing-connection-missing"
  | "reconciliation-outstanding"
  | "gateway-confirmation-pending";

export type AvailabilityTrigger = {
  kind: "read-in-flight";
} | {
  kind: "transport-unavailable";
  reason: string;
} | {
  kind: "engine-denied";
  code: "FORBIDDEN" | "STALE_SUBJECT" | "TENANT_SCOPE_INVALID";
} | {
  kind: "engine-conflict";
  code: "CONFLICT" | "INVALID_TRANSITION";
} | {
  kind: "engine-reconciliation";
  code: "PENDING_RECONCILIATION";
} | {
  kind: "engine-failed";
  code: string;
  reason: string;
} | {
  kind: "stale-read";
  reason: string;
} | {
  kind: "authorized-read-empty";
} | {
  kind: "authorized-read-content";
} | {
  kind: "gates-open";
  gates: ReadonlyArray<{ gate: string; owner: string }>;
} | {
  kind: "marketing-connection-missing";
} | {
  kind: "reconciliation-outstanding";
  reason: string;
} | {
  kind: "gateway-confirmation-pending";
};

/** Trigger kinds a code exists for; successful content stays unmapped. */
export type MappedTriggerKind = Exclude<AvailabilityTriggerKind, "authorized-read-content">;

/** Trigger kind to state code. `authorized-read-content` stays unmapped. */
export const TRIGGER_STATE: Record<MappedTriggerKind, AvailabilityCode> = {
  "read-in-flight": "loading",
  "transport-unavailable": "not-available",
  "engine-denied": "permission-denied",
  "engine-conflict": "stale",
  "engine-reconciliation": "pending-reconciliation",
  "engine-failed": "failed",
  "stale-read": "stale",
  "authorized-read-empty": "empty",
  "gates-open": "blocked",
  "marketing-connection-missing": "not-connected",
  "reconciliation-outstanding": "pending-reconciliation",
  "gateway-confirmation-pending": "blocked",
};

/**
 * Maps a machine engine error code to its trigger. Depends on GW-C5 (kickoff
 * §4.5 item 5): codes outside the confirmed set degrade to `engine-failed`
 * rather than inventing a state.
 */
export function engineErrorTrigger(code: string): AvailabilityTrigger {
  if (code === "FORBIDDEN" || code === "STALE_SUBJECT" || code === "TENANT_SCOPE_INVALID") {
    return { kind: "engine-denied", code };
  }
  if (code === "CONFLICT" || code === "INVALID_TRANSITION") {
    return { kind: "engine-conflict", code };
  }
  if (code === "PENDING_RECONCILIATION") {
    return { kind: "engine-reconciliation", code };
  }
  return { kind: "engine-failed", code, reason: "The engine returned an unclassified error." };
}

/** Per screen: the triggers it can produce, each with its detail wording. */
export type ScreenAvailabilityRules = Readonly<
  Partial<Record<AvailabilityTriggerKind, string>>
>;

export const SCREEN_AVAILABILITY_RULES: Record<AvailabilityScreen, ScreenAvailabilityRules> = {
  "sign-in-scope": {
    "transport-unavailable": "The gateway is unreachable; the sign-in attempt did not complete.",
    "engine-denied": "The gateway rejected these credentials; no session was started.",
    "engine-failed": "Sign-in failed; no session was started.",
    "gateway-confirmation-pending":
      "Sign-in and scope selection wait on the Phase-0 gateway confirmations (kickoff §4.5 items 1-3).",
  },
  overview: {
    "read-in-flight": "Reading pilot projections.",
    "transport-unavailable":
      "A source projection is unreachable; other panels keep their own states and are never zeroed.",
    "engine-denied": "An owning service denied this principal for a projection; the panel is not empty.",
    "engine-failed": "A projection read failed; the panel is not rendered as empty.",
    "stale-read": "A projection was read before newer data; the affected panels are labeled stale.",
    "authorized-read-empty": "All authorized projection reads succeeded and returned no rows.",
    "gateway-confirmation-pending":
      "The overview waits on the Phase-0 gateway confirmations (kickoff §4.5 items 1-3).",
  },
  "sites-assistant": {
    "read-in-flight": "Reading the site and its assistant configuration from the Website Engine.",
    "transport-unavailable": "The Website Engine did not answer the site read.",
    "engine-denied": "The Website Engine denied this principal on the requested site.",
    "engine-conflict": "A configuration change conflicts with the version shown.",
    "engine-failed": "The site read failed; nothing is shown as empty.",
    "stale-read": "A newer assistant configuration version superseded the one shown.",
    "authorized-read-empty": "The authorized site read succeeded and returned no configuration.",
    "gates-open": "Setup and enablement stay blocked until the named gates close.",
    "marketing-connection-missing": "No Marketing connection is mapped for this site.",
    "reconciliation-outstanding": "A write outcome is still reconciling; retry controls stay off.",
    "gateway-confirmation-pending":
      "Site and assistant reads wait on the Phase-0 gateway confirmations (kickoff §4.5 items 1-3).",
  },
  leads: {
    "read-in-flight": "Reading the authorized inbox.",
    "transport-unavailable": "Marketing Engine did not answer the inbox read.",
    "engine-denied":
      "Marketing Engine denied this principal; rows render from handoff metadata only.",
    "engine-conflict": "A receipt update conflicts with the shown lead state.",
    "engine-failed": "The inbox read failed; the inbox is not rendered as empty.",
    "stale-read": "A newer consent or policy version applies to the shown rows.",
    "authorized-read-empty": "The authorized inbox read succeeded and returned no leads.",
    "gates-open": "Inbox features stay blocked until the named intake gates close.",
    "marketing-connection-missing": "No Marketing connection is mapped for this site; no inbox read is possible.",
    "reconciliation-outstanding": "A lead handoff outcome is still reconciling; contact waits.",
    "gateway-confirmation-pending":
      "Inbox reads wait on the gateway membership and error confirmations (kickoff §4.5 items 3 and 5).",
  },
  connections: {
    "read-in-flight": "Reading Marketing connection mappings.",
    "transport-unavailable": "The Engine did not answer the connection read.",
    "engine-denied": "The Engine denied this principal on the connection read.",
    "engine-failed": "The connection read failed; nothing is shown as empty.",
    "authorized-read-empty": "The authorized connection read succeeded and listed no Marketing mappings.",
    "marketing-connection-missing": "This site has no Marketing mapping; readiness evidence is absent.",
    "gateway-confirmation-pending":
      "Connection reads wait on the Phase-0 gateway confirmations (kickoff §4.5 items 1-3).",
  },
  content: {
    "read-in-flight": "Reading content documents, versions and decision requests.",
    "transport-unavailable": "The Website Engine did not answer the content read.",
    "engine-denied": "The Website Engine denied this principal on the content read.",
    "engine-failed": "The content read failed; nothing is shown as empty.",
    "authorized-read-empty":
      "The authorized content read succeeded and returned no documents or requests.",
    "gates-open": "Content review and publishing stay blocked until the named gates close.",
    "gateway-confirmation-pending":
      "Content reads wait on the Phase-0 gateway confirmations (kickoff §4.5 items 1-3).",
  },
  release: {
    "read-in-flight": "Reading release manifests, item lineage and deploy runs.",
    "transport-unavailable": "The Website Engine did not answer the release read.",
    "engine-denied": "The Website Engine denied this principal on the release read.",
    "engine-failed": "The release read failed; nothing is shown as empty.",
    "authorized-read-empty": "The authorized release read succeeded and returned no manifests.",
    "gateway-confirmation-pending":
      "Release reads wait on the Phase-0 gateway confirmations (kickoff §4.5 items 1-3).",
  },
  locales: {
    "read-in-flight": "Reading the translation policy and generated artifacts.",
    "transport-unavailable": "The Website Engine did not answer the locales read.",
    "engine-denied": "The Website Engine denied this principal on the locales read.",
    "engine-failed": "The locales read failed; nothing is shown as empty.",
    "authorized-read-empty":
      "The authorized locales read succeeded and returned no policy or artifacts.",
    "gateway-confirmation-pending":
      "Locale reads wait on the Phase-0 gateway confirmations (kickoff §4.5 items 1-3).",
  },
  measurement: {
    "read-in-flight": "Reading analytics connections and metrics snapshots.",
    "transport-unavailable": "The Website Engine did not answer the measurement read.",
    "engine-denied": "The Website Engine denied this principal on the measurement read.",
    "engine-failed": "The measurement read failed; nothing is shown as empty.",
    "authorized-read-empty":
      "The authorized measurement read succeeded and returned no connections or snapshots.",
    "gateway-confirmation-pending":
      "Measurement reads wait on the Phase-0 gateway confirmations (kickoff §4.5 items 1-3).",
  },
  performance: {
    "read-in-flight": "Reading GEO observations, content insights and enhancement proposals.",
    "transport-unavailable": "The Website Engine did not answer the performance read.",
    "engine-denied": "The Website Engine denied this principal on the performance read.",
    "engine-failed": "The performance read failed; nothing is shown as empty.",
    "authorized-read-empty":
      "The authorized performance read succeeded and returned no observations, insights or proposals.",
    "gateway-confirmation-pending":
      "Performance reads wait on the Phase-0 gateway confirmations (kickoff §4.5 items 1-3).",
  },
  social: {
    "read-in-flight": "Reading social post drafts, frozen versions, publications and accounts.",
    "transport-unavailable": "The Website Engine did not answer the social read.",
    "engine-denied": "The Website Engine denied this principal on the social read.",
    "engine-failed": "The social read failed; nothing is shown as empty.",
    "authorized-read-empty":
      "The authorized social read succeeded and returned no drafts, versions, publications or accounts.",
    "gateway-confirmation-pending":
      "Social reads wait on the Phase-0 gateway confirmations (kickoff §4.5 items 1-3).",
  },
};

function renderDetail(template: string, trigger: AvailabilityTrigger): string {
  if (trigger.kind === "engine-denied") {
    return `${template} (engine code ${trigger.code})`;
  }
  if (trigger.kind === "gates-open") {
    const named = trigger.gates
      .map((entry) => `${entry.gate} (${entry.owner})`)
      .join("; ");
    return `${template} Open gates: ${named}.`;
  }
  if ("reason" in trigger && trigger.reason !== "") {
    return `${template} ${trigger.reason}`;
  }
  return template;
}

/** Maps an outcome to the screen's availability, or null to render content. */
export function screenAvailability(
  screen: AvailabilityScreen,
  trigger: AvailabilityTrigger,
): Availability | null {
  if (trigger.kind === "authorized-read-content") return null;
  const template = SCREEN_AVAILABILITY_RULES[screen][trigger.kind];
  if (template === undefined) return null;
  const code = TRIGGER_STATE[trigger.kind];
  return { code, detail: renderDetail(template, trigger) };
}

/** The screen's coverage of the nine states, by code. */
export function screenStateCoverage(screen: AvailabilityScreen): readonly AvailabilityCode[] {
  const rules = SCREEN_AVAILABILITY_RULES[screen];
  const codes = Object.keys(rules).map((kind) => TRIGGER_STATE[kind as MappedTriggerKind]);
  return [...new Set(codes)].sort();
}
