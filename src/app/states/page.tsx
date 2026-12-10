import { AvailabilityState } from "@/components/kit/availability-state";
import { AVAILABILITY_CODES, AVAILABILITY_LABELS, type AvailabilityCode } from "@/types/availability";

/**
 * L5 — demonstrator route for the nine availability states (acceptance for
 * W-00). Every detail below is fictional layout fixture data (plan §10): the
 * real mapping rules per screen land with their features in W-01.
 */
const FICTIONAL_DETAILS: Record<AvailabilityCode, string> = {
  "not-connected": "Fictional: the site has no Marketing connection mapped, so nothing reads.",
  "not-available": "Fictional: the engine is unreachable; no counts are shown.",
  loading: "Fictional: an authorized read is in flight.",
  empty: "Fictional: an authorized read succeeded and returned nothing.",
  stale: "Fictional: the panel shows a read taken before the latest update.",
  "permission-denied": "Fictional: this operator lacks permission for contact details.",
  failed: "Fictional: the read failed with a retryable transport error.",
  blocked:
    "Fictional: enablement is blocked by a named gate whose owning service has not delivered it.",
  "pending-reconciliation": "Fictional: a mutation's outcome is unknown until it is reconciled.",
};

export default function StatesPage() {
  return (
    <>
      <h1 className="text-display text-fg">Availability states</h1>
      <p className="mt-control max-w-prose text-body text-fg">
        All nine availability states from plan §4.2, each with its text label (colour is never the
        sole signal) and an explaining detail.
      </p>
      <p className="mt-control max-w-prose text-body font-medium text-warn">
        Fixture demonstration: every detail below is fictional.
      </p>
      <ol className="mt-card grid max-w-prose list-none gap-card">
        {AVAILABILITY_CODES.map((code) => (
          <li key={code} aria-label={AVAILABILITY_LABELS[code]}>
            <AvailabilityState code={code} detail={FICTIONAL_DETAILS[code]} />
          </li>
        ))}
      </ol>
    </>
  );
}
