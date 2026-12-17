import { GatewayPendingScreen } from "@/components/kit/availability-state";
import { ScreenHeader } from "@/components/kit/screen-header";
import { SOCIAL_PUBLICATION_DECISION_NOTE } from "@/features/social/read";
import { getSession, screenHoldReason } from "@/server/session";

/**
 * L5 — social screen (W-07 preview, contract v0.7). Read paths only: post
 * drafts, frozen versions with the platform-bound post hash, the
 * per-destination publications with their reconciliation evidence, and the
 * account connections, behind socialPostDraftsBySite,
 * socialPostVersionsByDraft, socialPublicationsByVersion and
 * socialAccountsBySite. Publishing stays the human decision recorded under
 * the signed-in person via the decision flow; this screen states that
 * explicitly as prose above the blocked state, with no working control,
 * and dispatches nothing.
 */
const NOT_WIRED_REASON =
  "The social engine domain — post drafts, their frozen versions, publications and connected accounts — is not wired to this screen yet, so nothing is requested from the engine.";

export default async function SocialPage() {
  const session = await getSession();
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
      <GatewayPendingScreen screen="social" reason={screenHoldReason(session, NOT_WIRED_REASON)} />
    </>
  );
}
