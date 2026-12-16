import { GatewayPendingScreen } from "@/components/kit/availability-state";
import { ScreenHeader } from "@/components/kit/screen-header";
import { getSession } from "@/server/session";

/**
 * L5 — operator overview. The overview has no wired projection: its panels
 * would each carry their own availability state from their owning service
 * (plan §4), and none is reachable until sign-in/confirmations land, so the
 * screen renders the blocked pending-session state and links to the operator
 * screens. No invented health numbers, no fake progress.
 */
export default function OverviewPage() {
  const session = getSession();
  return (
    <>
      <ScreenHeader
        eyebrow="Lead pilot"
        title="Overview"
        purpose="Pilot health, pending work and source-specific readiness, each panel sourced from its owning service. No projection is wired yet and no counts are shown ahead of authorized reads."
      />
      <GatewayPendingScreen screen="overview" reason={session.reason} />
    </>
  );
}
