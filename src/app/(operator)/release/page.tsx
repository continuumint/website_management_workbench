import { AvailabilityNotice } from "@/components/kit/availability-state";
import { ScreenHeader } from "@/components/kit/screen-header";
import {
  readReleaseView,
  RELEASE_DECISION_NOTE,
  type ReleaseView,
} from "@/features/release/read";
import {
  DeployRunsPanel,
  ReleaseItemListPanel,
  ReleaseManifestListPanel,
} from "@/features/release/panels";
import { requireScreenKind } from "@/server/capability-guards";
import { getSession } from "@/server/session";

import { engineReadScreen } from "../engine-read-screen";

/**
 * L5 — release screen (W-04 preview, contract v0.4). Read paths only:
 * manifests, item lineage and deploy runs with their reconciliation states
 * behind releaseManifest(List), releaseItemsByManifest and
 * deployRunsByManifest. Deploy authorization runs under the signed-in
 * person's identity through the future decision surface; approved_by is
 * rejected by the engine and this screen states that explicitly with no
 * working control.
 */

function ReleaseBody({ view }: { view: ReleaseView }) {
  return (
    <>
      <ReleaseManifestListPanel view={view.manifests} />
      {view.detail === null ? null : (
        <>
          <ReleaseItemListPanel view={view.detail} />
          <DeployRunsPanel view={view.detail} authorizationNote={RELEASE_DECISION_NOTE} />
        </>
      )}
    </>
  );
}

export default async function ReleasePage() {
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
        eyebrow="Publishing"
        title="Release"
        note={`Authorization note: ${RELEASE_DECISION_NOTE}`}
        purpose="Frozen release manifests, their frozen item lineage (subject hash and exact version per item) and the fenced deploy runs that claim them, from the Website Engine. A run whose lease expired or whose outcome is unknown renders as pending reconciliation — the engine never treats those as failures — and this phase reads them and dispatches nothing."
      />
      {await engineReadScreen({
        screen: "release",
        session,
        read: (input) => readReleaseView(input),
        render: (view) => <ReleaseBody view={view} />,
      })}
    </>
  );
}
