import { GatewayPendingScreen } from "@/components/kit/availability-state";
import { DECISION_IDENTITY_NOTE } from "@/features/content/read";
import { getSession } from "@/server/session";

/**
 * L5 — content/review screen (W-03 preview, contract v0.3). Read paths
 * only: documents, version lineage and the decision queue behind
 * decisionRequestList. The future decision surface renders decisions under
 * the signed-in person's identity; approved_by is rejected by the engine
 * and this screen states that explicitly with no working control.
 */
export default function ContentPage() {
  const session = getSession();
  return (
    <>
      <h1 className="text-display text-fg">Content</h1>
      <p className="mt-control max-w-prose text-body text-fg">
        Content documents, version lineage (locale and content hash per version) and the human
        review queue from the Website Engine, per site. Review requests name their subject and
        requester; this phase reads them and dispatches nothing.
      </p>
      <p className="mt-control max-w-prose text-body text-fg-muted">
        {`Review note: ${DECISION_IDENTITY_NOTE}`}
      </p>
      <GatewayPendingScreen screen="content" reason={session.reason} />
    </>
  );
}
