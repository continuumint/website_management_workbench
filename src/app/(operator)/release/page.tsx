import { GatewayPendingScreen } from "@/components/kit/availability-state";
import { RELEASE_DECISION_NOTE } from "@/features/release/read";
import { getSession } from "@/server/session";

/**
 * L5 — release screen (W-04 preview, contract v0.4). Read paths only:
 * manifests, item lineage and deploy runs with their reconciliation states
 * behind releaseManifest(List), releaseItemsByManifest and
 * deployRunsByManifest. Deploy authorization runs under the signed-in
 * person's identity through the future decision surface; approved_by is
 * rejected by the engine and this screen states that explicitly with no
 * working control.
 */
export default function ReleasePage() {
  const session = getSession();
  return (
    <>
      <h1 className="text-display text-fg">Release</h1>
      <p className="mt-control max-w-prose text-body text-fg">
        Frozen release manifests, their frozen item lineage (subject hash and exact version per
        item) and the fenced deploy runs that claim them, from the Website Engine. A run whose
        lease expired or whose outcome is unknown renders as pending reconciliation — the engine
        never treats those as failures — and this phase reads them and dispatches nothing.
      </p>
      <p className="mt-control max-w-prose text-body text-fg-muted">
        {`Authorization note: ${RELEASE_DECISION_NOTE}`}
      </p>
      <GatewayPendingScreen screen="release" reason={session.reason} />
    </>
  );
}
