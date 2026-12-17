import { GatewayPendingScreen } from "@/components/kit/availability-state";
import { ScreenHeader } from "@/components/kit/screen-header";
import { getSessionDetailed } from "@/server/session";

/**
 * L5 — operator overview. Minimal phase-1 wiring:
 *  - When `getSessionDetailed()` returns an authorized session, the screen
 *    renders a panel identifying the principal and a sign-out form.
 *  - Otherwise it renders the original pending-gateway-confirmation state.
 */
export default async function OverviewPage() {
  const session = await getSessionDetailed();
  if (session.status === "authorized") {
    return (
      <>
        <ScreenHeader
          eyebrow="Lead pilot"
          title="Overview"
          purpose={`Signed in as ${session.subject}. The remaining overview panels are not wired in phase 1.`}
        />
        <section
          className="mt-card max-w-prose rounded-card border bg-surface-raised p-control"
          data-session-status="authorized"
        >
          <p className="text-body text-fg">
            Phase 1 end-to-end proof: the workbench signed in against the live
            gateway and the session cookie resolved here.
          </p>
          <dl className="mt-control grid grid-cols-[auto_1fr] gap-x-control gap-y-meta text-meta text-fg-muted">
            <dt>Subject</dt>
            <dd data-session-subject>{session.subject}</dd>
            <dt>Expires</dt>
            <dd>{new Date(session.expiresAt).toISOString()}</dd>
            <dt>Scopes</dt>
            <dd>{session.memberScopes.length}</dd>
          </dl>
          <form method="post" action="/sign-out" className="mt-control">
            <button
              type="submit"
              className="rounded-full border bg-surface px-control font-mono text-meta leading-5 text-fg"
            >
              Sign out
            </button>
          </form>
        </section>
      </>
    );
  }
  return (
    <>
      <ScreenHeader
        eyebrow="Lead pilot"
        title="Overview"
        purpose="Pilot health, pending work and source-specific readiness, each panel sourced from its owning service. No projection is wired yet and no counts are shown ahead of authorized reads."
      />
      <GatewayPendingScreen screen="overview" reason={session.reason} />
    </>
  );
}
