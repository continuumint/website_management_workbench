import { GatewayPendingScreen } from "@/components/kit/availability-state";
import { ScreenHeader } from "@/components/kit/screen-header";
import { getSession, screenHoldReason } from "@/server/session";

/**
 * L5 — measurement screen (W-06 preview, contract v0.5). Own route rather
 * than an overview panel, mirroring the release screen: analytics
 * connections behind analyticsConnectionList (credential refs render as
 * reference labels only) and metrics snapshots behind metricsSnapshotList.
 * E-ANA-01 holds by construction here: an incomplete snapshot shows
 * complete=false, names its missing sources, and renders windows and data
 * as not available, never as zeros or invented aggregates.
 */
const NOT_WIRED_REASON =
  "The measurement engine domain — analytics connections and metrics snapshots — is not wired to this screen yet, so nothing is requested from the engine.";

export default async function MeasurementPage() {
  const session = await getSession();
  return (
    <>
      <ScreenHeader
        eyebrow="Measurement"
        title="Measurement"
        purpose="Analytics connections (source, property and a credential reference; a credential ref is a pointer name, never a secret) and the metrics snapshots they back, with each snapshot's window, timezone, completeness and missing sources from the Website Engine. This screen derives no aggregates: a snapshot's data is only ever shown as the recorded engine payload, labeled not a certified aggregate, and an incomplete snapshot's window renders as not available, never as zero."
      />
      <GatewayPendingScreen screen="measurement" reason={screenHoldReason(session, NOT_WIRED_REASON)} />
    </>
  );
}
