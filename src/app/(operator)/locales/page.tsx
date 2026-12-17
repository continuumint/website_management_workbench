import { GatewayPendingScreen } from "@/components/kit/availability-state";
import { ScreenHeader } from "@/components/kit/screen-header";
import { getSession, screenHoldReason } from "@/server/session";

/**
 * L5 — locales screen (W-05 preview, contract v0.5). Read paths only: the
 * active translation policy behind translationPolicyForSite and the
 * generated artifacts behind artifactList (kind, locale, content hash and
 * provenance "generated from" the policy and content versions). Locale
 * writes stay engine-side; this screen dispatches nothing and renders the
 * blocked state until its engine reads are connected.
 */
const NOT_WIRED_REASON =
  "The locales engine domain — the site's translation policy and the artifacts generated from it — is not wired to this screen yet, so nothing is requested from the engine.";

export default async function LocalesPage() {
  const session = await getSession();
  return (
    <>
      <ScreenHeader
        eyebrow="Publishing"
        title="Locales"
        purpose="The site's translation policy (required and optional locales with the engine's own locale counts) and the artifacts the engine generated from the active policy, each with its locale, content hash and provenance, from the Website Engine."
      />
      <GatewayPendingScreen screen="locales" reason={screenHoldReason(session, NOT_WIRED_REASON)} />
    </>
  );
}
