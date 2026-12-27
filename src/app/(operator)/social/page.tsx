import { AvailabilityNotice } from "@/components/kit/availability-state";
import { ScreenHeader } from "@/components/kit/screen-header";
import {
  readSocialView,
  SOCIAL_PUBLICATION_DECISION_NOTE,
  type SocialView,
} from "@/features/social/read";
import {
  SocialAccountsPanel,
  SocialPostDraftsPanel,
} from "@/features/social/panels";
import { requireScreenKind } from "@/server/capability-guards";
import { getSession } from "@/server/session";

import { engineReadScreen } from "../engine-read-screen";

/**
 * L5 — social screen (W-07 preview, contract v0.7). Read paths only: post
 * drafts, frozen versions with the platform-bound post hash, the
 * per-destination publications with their reconciliation evidence, and the
 * account connections, behind socialPostDraftsBySite,
 * socialPostVersionsByDraft, socialPublicationsByVersion and
 * socialAccountsBySite. Publishing stays the human decision recorded under
 * the signed-in person via the decision flow; this screen states that
 * explicitly as prose above the wired reads, with no working control, and
 * dispatches nothing beyond the authorized reads.
 */

function SocialBody({ view }: { view: SocialView }) {
  return (
    <>
      <SocialPostDraftsPanel view={view.drafts} />
      <SocialAccountsPanel view={view.accounts} />
    </>
  );
}

export default async function SocialPage() {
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
        eyebrow="Social"
        title="Social"
        purpose="Social post drafts, their frozen versions with the platform-bound post hash, the per-destination publications and the connected platform accounts, from the Website Engine. Each destination publishes independently, an ambiguous provider outcome renders as pending reconciliation with its evidence, never as success or failure, and this phase reads them and dispatches nothing."
      />
      <p className="mt-control max-w-prose text-body text-fg-muted">
        {`Authorization note: ${SOCIAL_PUBLICATION_DECISION_NOTE}`}
      </p>
      {await engineReadScreen({
        screen: "social",
        session,
        read: (input) => readSocialView(input),
        render: (view) => <SocialBody view={view} />,
      })}
    </>
  );
}
