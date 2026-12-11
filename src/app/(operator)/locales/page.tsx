import { GatewayPendingScreen } from "@/components/kit/availability-state";
import { getSession } from "@/server/session";

/**
 * L5 — locales screen (W-05 preview, contract v0.5). Read paths only: the
 * active translation policy behind translationPolicyForSite and the
 * generated artifacts behind artifactList (kind, locale, content hash and
 * provenance "generated from" the policy and content versions). Locale
 * writes stay engine-side; this screen dispatches nothing and renders the
 * pending-session blocked state until the gateway confirmations land.
 */
export default function LocalesPage() {
  const session = getSession();
  return (
    <>
      <h1 className="text-display text-fg">Locales</h1>
      <p className="mt-control max-w-prose text-body text-fg">
        The site&apos;s translation policy (required and optional locales with the engine&apos;s
        own locale counts) and the artifacts the engine generated from the active policy, each
        with its locale, content hash and provenance, from the Website Engine.
      </p>
      <GatewayPendingScreen screen="locales" reason={session.reason} />
    </>
  );
}
