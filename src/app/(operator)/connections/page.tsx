import { GatewayPendingScreen } from "@/components/kit/availability-state";
import { ScreenHeader } from "@/components/kit/screen-header";
import { getSession, screenHoldReason } from "@/server/session";

/**
 * L5 — Marketing connections screen (plan §4 Connections row). Its read is
 * marketingConnectionsBySite including readiness evidence; zero mappings
 * after a successful authorized read is the explicit not-connected state. It
 * renders the blocked state until its engine reads are connected.
 */
export default async function ConnectionsPage() {
  const session = await getSession();
  return (
    <>
      <ScreenHeader
        eyebrow="Lead pilot"
        title="Connections"
        purpose="Tenant/site Marketing mappings with allowed operations, contract version and readiness evidence from the Engine. A site with no recorded mapping reads as not connected — a green indicator elsewhere is not proof of intake certification."
      />
      <GatewayPendingScreen screen="connections" reason={screenHoldReason(session)} />
    </>
  );
}
