import { GatewayPendingScreen } from "@/components/kit/availability-state";
import { ScreenHeader } from "@/components/kit/screen-header";
import { DECISION_IDENTITY_NOTE } from "@/features/content/read";
import { getSession, screenHoldReason } from "@/server/session";

/**
 * L5 — content/review screen (W-03 preview, contract v0.3). Read paths
 * only: documents, version lineage and the decision queue behind
 * decisionRequestList. The future decision surface renders decisions under
 * the signed-in person's identity; approved_by is rejected by the engine
 * and this screen states that explicitly with no working control.
 */
const NOT_WIRED_REASON =
  "The content engine domain — content documents, their version lineage and the decision request queue — is not wired to this screen yet, so nothing is requested from the engine.";

export default async function ContentPage() {
  const session = await getSession();
  return (
    <>
      <ScreenHeader
        eyebrow="Publishing"
        title="Content"
        note={`Review note: ${DECISION_IDENTITY_NOTE}`}
        purpose="Content documents, version lineage (locale and content hash per version) and the human review queue from the Website Engine, per site. Review requests name their subject and requester; this phase reads them and dispatches nothing."
      />
      <GatewayPendingScreen screen="content" reason={screenHoldReason(session, NOT_WIRED_REASON)} />
    </>
  );
}
