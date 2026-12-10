import { AVAILABILITY_LABELS, type Availability, type AvailabilityCode } from "@/types/availability";

/**
 * L3 kit — availability state (plan §4.2 nine states, plan §10 quality bar).
 *
 * Renders the canonical label text plus the detail that explains the state,
 * so colour is never the sole signal. Tones per analytics/kickoff §5: not
 * connected, loading and empty read as resting; degraded outcomes (stale,
 * blocked, pending reconciliation, not available) read as warn; permission
 * denial and failure read as danger. `empty` reaches this component only
 * after a successful authorized read.
 */

type AvailabilityTone = "resting" | "warn" | "danger";

const TONE_FOR_CODE: Record<AvailabilityCode, AvailabilityTone> = {
  "not-connected": "resting",
  loading: "resting",
  empty: "resting",
  stale: "warn",
  blocked: "warn",
  "pending-reconciliation": "warn",
  "not-available": "danger",
  "permission-denied": "danger",
  failed: "danger",
};

const TONE_CLASSES: Record<AvailabilityTone, string> = {
  resting: "border-border text-fg-muted",
  warn: "border-warn text-warn",
  danger: "border-danger text-danger",
};

export function AvailabilityState({ code, detail }: Availability) {
  const tone = TONE_FOR_CODE[code];
  return (
    <section
      className={`flex flex-col gap-control rounded-lg border bg-surface-raised p-control ${TONE_CLASSES[tone]}`}
      data-availability-code={code}
    >
      <span
        title={AVAILABILITY_LABELS[code]}
        className="w-fit rounded-full border bg-surface px-control font-mono text-meta leading-5 text-fg"
      >
        {AVAILABILITY_LABELS[code]}
      </span>
      <p className="text-body text-fg">{detail}</p>
    </section>
  );
}
