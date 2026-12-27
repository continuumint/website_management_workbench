import { AvailabilityNotice } from "@/components/kit/availability-state";
import { ScreenHeader } from "@/components/kit/screen-header";
import {
  readPerformanceView,
  type PerformanceView,
} from "@/features/performance/read";
import {
  ContentInsightsPanel,
  EnhancementProposalsPanel,
  GeoObservationsPanel,
} from "@/features/performance/panels";
import { requireScreenKind } from "@/server/capability-guards";
import { getSession } from "@/server/session";

import { engineReadScreen } from "../engine-read-screen";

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

function PerformanceBody({ view }: { view: PerformanceView }) {
  return (
    <>
      {view.observations === null ? null : (
        <GeoObservationsPanel view={view.observations} />
      )}
      {view.insights === null ? null : <ContentInsightsPanel view={view.insights} />}
      {view.proposals === null ? null : (
        <EnhancementProposalsPanel view={view.proposals} />
      )}
    </>
  );
}

export default async function PerformancePage() {
  const session = await getSession();
  const screen = await requireScreenKind(session);
  if (screen.kind === "denied" || screen.kind === "unavailable") {
    return (
      <AvailabilityNotice
        code={screen.kind === "denied" ? "permission-denied" : "not-available"}
        detail={screen.reason}
      />
    );
  }
  return (
    <>
      <ScreenHeader
        eyebrow="Measurement"
        title="Performance"
        purpose="GEO observations with their query cohort, locale, surface, citations and the engine-recorded status label, content insights with their baseline and comparison windows plus confounder notes, and enhancement proposals with their decision status, proposed text, limitations and bound insight/baseline versions from the Website Engine. This screen derives no aggregates: an observation's unavailable status renders as that label, never as a zero or a score, and a proposal is accepted only by the signed-in person via the decision flow (approved_by is rejected by the engine); that acceptance creates no version and no release."
      />
      {await engineReadScreen({
        screen: "performance",
        session,
        read: (input) => readPerformanceView(input),
        render: (view) => <PerformanceBody view={view} />,
      })}
    </>
  );
}
