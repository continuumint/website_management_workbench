import type { ReactNode } from "react";

import { AVAILABILITY_LABELS, type Availability, type AvailabilityCode } from "@/types/availability";
import { screenAvailability, type AvailabilityScreen } from "@/lib/availability-mapping";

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

/* The label chip shared by the state card and the notice: text first, tone second. */
const STATE_LABEL = "w-fit rounded-full border bg-surface px-control font-mono text-meta leading-5 text-fg";

export function AvailabilityState({ code, detail }: Availability) {
  const tone = TONE_FOR_CODE[code];
  return (
    <section
      className={`flex flex-col gap-control rounded-card border bg-surface-raised p-control ${TONE_CLASSES[tone]}`}
      data-availability-code={code}
    >
      <span title={AVAILABILITY_LABELS[code]} className={STATE_LABEL}>
        {AVAILABILITY_LABELS[code]}
      </span>
      <p className="text-body text-fg">{detail}</p>
    </section>
  );
}

/**
 * L3 kit — the blocked / pending notice shared by every screen that withholds
 * its reads while no session can exist (plan §6: no half-working
 * authenticated state). It renders beside AvailabilityState because kit
 * modules never import one another (L3 zone). The state label and its detail
 * print once; an optional note says what the screen withholds meanwhile.
 */
export function AvailabilityNotice({
  code,
  detail,
  note,
}: {
  code: AvailabilityCode;
  detail: string;
  note?: ReactNode;
}) {
  const tone = TONE_FOR_CODE[code];
  return (
    <div
      className={`flex flex-col gap-control rounded-card border bg-surface-raised p-card ${TONE_CLASSES[tone]}`}
      data-availability-code={code}
    >
      <span className={STATE_LABEL}>{AVAILABILITY_LABELS[code]}</span>
      <p className="max-w-prose text-body text-fg">{detail}</p>
      {note ? <p className="max-w-prose text-body text-fg-muted">{note}</p> : null}
    </div>
  );
}

/**
 * L3 kit — the blocked screen state while the session is pending (W-01).
 * Lives beside AvailabilityState so the kit stays a single import surface:
 * kit modules never import one another (L3 zone). Renders the mapped
 * `gateway-confirmation-pending` state for the screen with the session reason
 * once (the screen-level mapping text repeats the same gateway confirmation)
 * plus the explicit no-dispatch notice; there is no half-working
 * authenticated state to render instead (plan §6).
 */export function GatewayPendingScreen({
  screen,
  reason,
}: {
  screen: AvailabilityScreen;
  reason: string;
}) {
  const pending = screenAvailability(screen, { kind: "gateway-confirmation-pending" });
  if (pending === null) {
    throw new Error(
      `Screen "${screen}" must map the gateway-confirmation-pending trigger; a pending session may never render as content.`,
    );
  }
  return (
    <div className="mt-card">
      <AvailabilityNotice
        code={pending.code}
        detail={pending.detail}
        note={
          <>
            {reason} While the session is pending this screen dispatches no engine read: the
            transport seam is not wired, and it is exercised only by fictional, labeled fixture
            tests.
          </>
        }
      />
    </div>
  );
}
