import { AvailabilityNotice } from "@/components/kit/availability-state";
import { ScreenHeader } from "@/components/kit/screen-header";
import {
  readMeasurementView,
  type MeasurementView,
} from "@/features/measurement/read";
import {
  AnalyticsConnectionsPanel,
  MetricsSnapshotsPanel,
} from "@/features/measurement/panels";
import { requireScreenKind } from "@/server/capability-guards";
import { getSession } from "@/server/session";

import { engineReadScreen } from "../engine-read-screen";

/**
 * L5 — measurement screen (W-06 preview, contract v0.5). Own route rather
 * than an overview panel, mirroring the release screen: analytics
 * connections behind analyticsConnectionList (credential refs render as
 * reference labels only) and metrics snapshots behind metricsSnapshotList.
 * E-ANA-01 holds by construction here: an incomplete snapshot shows
 * complete=false, names its missing sources, and renders windows and data
 * as not available, never as zeros or invented aggregates.
 */

function MeasurementBody({ view }: { view: MeasurementView }) {
  return (
    <>
      {view.connections === null ? null : (
        <AnalyticsConnectionsPanel view={view.connections} />
      )}
      {view.snapshots === null ? null : (
        <MetricsSnapshotsPanel view={view.snapshots} />
      )}
    </>
  );
}

export default async function MeasurementPage() {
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
        title="Measurement"
        purpose="Analytics connections (source, property and a credential reference; a credential ref is a pointer name, never a secret) and the metrics snapshots they back, with each snapshot's window, timezone, completeness and missing sources from the Website Engine. This screen derives no aggregates: a snapshot's data is only ever shown as the recorded engine payload, labeled not a certified aggregate, and an incomplete snapshot's window renders as not available, never as zero."
      />
      {await engineReadScreen({
        screen: "measurement",
        session,
        read: (input) => readMeasurementView(input),
        render: (view) => <MeasurementBody view={view} />,
      })}
    </>
  );
}
