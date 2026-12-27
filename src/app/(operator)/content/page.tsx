import { redirect } from "next/navigation";

import { AvailabilityNotice } from "@/components/kit/availability-state";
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
  DecisionOutcomeNotice,
  decisionResult,
  decisionResultPath,
  type DecisionResultParams,
  type DecisionResultView,
} from "@/features/content/panels";
import { requireScreenKind } from "@/server/capability-guards";
import { recordContentDecision } from "@/server/content-decision";
import { getSession } from "@/server/session";

import { engineReadScreen } from "../engine-read-screen";

/**
 * L5 — content/review screen (W-03 preview, contract v0.3). Documents and
 * the decision queue behind contentDocumentList and decisionRequestList; a
 * pending request is approved or rejected from its row and the outcome
 * returns to this page in the query. Per-document version lineage hangs off
 * a future subpage and is not shown here.
 */

type ContentSearch = DecisionResultParams;

function ContentBody({
  view,
  outcome,
  decideAction,
}: {
  view: ContentView;
  outcome: DecisionResultView | null;
  decideAction: (formData: FormData) => Promise<void>;
}) {
  return (
    <>
      <ContentDocumentPanel view={view.documents} />
      <ContentDecisionQueuePanel
        view={view.decisions}
        outcome={outcome}
        decideAction={decideAction}
      />
    </>
  );
}

export default async function ContentPage({
  searchParams,
}: {
  searchParams?: Promise<ContentSearch>;
}) {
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
  const params = (await searchParams) ?? {};
  const outcome = decisionResult(params);
  return (
    <>
      <ScreenHeader
        eyebrow="Publishing"
        title="Content"
        note={`Review note: ${DECISION_IDENTITY_NOTE}`}
        purpose="Content documents, version lineage (locale and content hash per version) and the human review queue from the Website Engine, per site. Review requests name their subject and requester; a pending request is approved or rejected from its row, under the signed-in person and bound to the subject hash and revision the row shows. Per-document version lineage hangs off the document subpage."
      />
      <DecisionOutcomeNotice outcome={outcome} />
      {await engineReadScreen({
        screen: "content",
        session,
        read: (input) => readContentView(input),
        render: (view) => (
          <ContentBody view={view} outcome={outcome} decideAction={decideAction} />
        ),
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

async function decideAction(formData: FormData): Promise<void> {
  "use server";
  redirect(decisionResultPath(await recordContentDecision(formData)));
}
