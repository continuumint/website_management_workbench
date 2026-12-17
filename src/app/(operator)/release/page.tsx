import { GatewayPendingScreen } from "@/components/kit/availability-state";
import { ScreenHeader } from "@/components/kit/screen-header";
import { RELEASE_DECISION_NOTE } from "@/features/release/read";
import { getSession, screenHoldReason } from "@/server/session";

/**
 * L5 — release screen (W-04 preview, contract v0.4). Read paths only:
 * manifests, item lineage and deploy runs with their reconciliation states
 * behind releaseManifest(List), releaseItemsByManifest and
 * deployRunsByManifest. Deploy authorization runs under the signed-in
 * person's identity through the future decision surface; approved_by is
 * rejected by the engine and this screen states that explicitly with no
 * working control.
 */
const NOT_WIRED_REASON =
  "The release engine domain — frozen manifests, their item lineage and the deploy runs that claim them — is not wired to this screen yet, so nothing is requested from the engine.";

export default async function ReleasePage() {
  const session = await getSession();
  return (
    <>
      <ScreenHeader
        eyebrow="Publishing"
        title="Release"
        note={`Authorization note: ${RELEASE_DECISION_NOTE}`}
        purpose="Frozen release manifests, their frozen item lineage (subject hash and exact version per item) and the fenced deploy runs that claim them, from the Website Engine. A run whose lease expired or whose outcome is unknown renders as pending reconciliation — the engine never treats those as failures — and this phase reads them and dispatches nothing."
      />
      <GatewayPendingScreen screen="release" reason={screenHoldReason(session, NOT_WIRED_REASON)} />
    </>
  );
}
