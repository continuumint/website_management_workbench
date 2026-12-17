import { Panel } from "@/components/kit/panel";
import { ScreenHeader } from "@/components/kit/screen-header";
import {
  DECISION_IDENTITY_NOTE,
  readContentView,
  type ContentView,
} from "@/features/content/read";
import {
  ContentDecisionQueuePanel,
  ContentDocumentPanel,
} from "@/features/content/panels";
import { getSession } from "@/server/session";

import { engineReadScreen } from "../engine-read-screen";

/**
 * L5 — content/review screen (W-03 preview, contract v0.3). Read paths
 * only: documents, version lineage and the decision queue behind
 * contentDocumentList and decisionRequestList. The future decision
 * surface renders decisions under the signed-in person's identity;
 * approved_by is rejected by the engine and this screen states that
 * explicitly with no working control. Per-document version lineage hangs
 * off a future subpage and is not shown here.
 */

function ContentBody({ view }: { view: ContentView }) {
  return (
    <>
      <ContentDocumentPanel view={view.documents} />
      <ContentDecisionQueuePanel view={view.decisions} />
    </>
  );
}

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
      {await engineReadScreen({
        screen: "content",
        session,
        read: (input) => readContentView(input),
        render: (view) => <ContentBody view={view} />,
      })}
      <Panel
        title="Version lineage"
        eyebrow="Content scope"
        className="mt-card max-w-prose"
      >
        <p className="text-body text-fg-muted">
          Version lineage is per document; it renders on the document subpage once
          the surface is wired there.
        </p>
      </Panel>
    </>
  );
}
