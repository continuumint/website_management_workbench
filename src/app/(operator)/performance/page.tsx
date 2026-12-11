import { GatewayPendingScreen } from "@/components/kit/availability-state";
import { getSession } from "@/server/session";

/**
 * L5 — performance screen (W-06 preview, contract v0.6). GEO observations
 * render their engine-recorded status labels (cited / not-observed /
 * unavailable / not-checked) verbatim; an unavailable observation is
 * never a zero or a score, and no aggregate is derived here. Content
 * insights render their windows and confounder notes verbatim, so
 * paid/social confounders stay visibly attached to the evidence. Enhancement
 * proposals are drafts bound to exact insight and baseline versions; a
 * proposal is accepted only by the signed-in person via the human decision
 * flow (engine-side agent actor or approved_by is rejected), and that
 * decision creates no content version and no release.
 */
export default function PerformancePage() {
  const session = getSession();
  return (
    <>
      <h1 className="text-display text-fg">Performance</h1>
      <p className="mt-control max-w-prose text-body text-fg">
        GEO observations with their query cohort, locale, surface, citations and the
        engine-recorded status label, content insights with their baseline and comparison
        windows plus confounder notes, and enhancement proposals with their decision
        status, proposed text, limitations and bound insight/baseline versions from the
        Website Engine. This screen derives no aggregates: an observation&apos;s
        unavailable status renders as that label, never as a zero or a score, and a
        proposal is accepted only by the signed-in person via the decision flow
        (approved_by is rejected by the engine); that acceptance creates no version and
        no release.
      </p>
      <GatewayPendingScreen screen="performance" reason={session.reason} />
    </>
  );
}
