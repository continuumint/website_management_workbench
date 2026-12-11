import { GatewayPendingScreen } from "@/components/kit/availability-state";
import { getSession } from "@/server/session";

/**
 * L5 — sites / assistant setup screen (plan §5.1). The read surface it will
 * render — active configuration version, approved public knowledge, locales,
 * AI disclosure, lead fields, retention/contact policy and model/provider
 * terms from assistantConfigVersionsBySite, plus blocking siteReadiness
 * gates — is reached only through the pending data seam, so the screen states
 * the blocker instead of showing a config surface no transport can read.
 */
export default function SitesPage() {
  const session = getSession();
  return (
    <>
      <h1 className="text-display text-fg">Sites / assistant setup</h1>
      <p className="mt-control max-w-prose text-body text-fg">
        Operator setup shows the active configuration version, approved public knowledge,
        supported locales, AI disclosure, contact purpose, minimal lead fields, retention policy,
        model/provider terms, abuse controls, evaluation result and fallback route — with the
        Marketing certification gates named whenever they are open. None of it renders until
        sign-in and the gateway confirmations land.
      </p>
      <GatewayPendingScreen screen="sites-assistant" reason={session.reason} />
    </>
  );
}
