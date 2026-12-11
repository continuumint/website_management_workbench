import { GatewayPendingScreen } from "@/components/kit/availability-state";
import { getSession } from "@/server/session";

/**
 * L5 — measurement screen (W-06 preview, contract v0.5). Own route rather
 * than an overview panel, mirroring the release screen: analytics
 * connections behind analyticsConnectionList (credential refs render as
 * reference labels only) and metrics snapshots behind metricsSnapshotList.
 * E-ANA-01 holds by construction here: an incomplete snapshot shows
 * complete=false, names its missing sources, and renders windows and data
 * as not available, never as zeros or invented aggregates.
 */
export default function MeasurementPage() {
  const session = getSession();
  return (
    <>
      <h1 className="text-display text-fg">Measurement</h1>
      <p className="mt-control max-w-prose text-body text-fg">
        Analytics connections (source, property and a credential reference; a credential ref is a
        pointer name, never a secret) and the metrics snapshots they back, with each
        snapshot&apos;s window, timezone, completeness and missing sources from the Website
        Engine. This screen derives no aggregates: a snapshot&apos;s data is only ever shown as
        the recorded engine payload, labeled not a certified aggregate, and an incomplete
        snapshot&apos;s window renders as not available, never as zero.
      </p>
      <GatewayPendingScreen screen="measurement" reason={session.reason} />
    </>
  );
}
