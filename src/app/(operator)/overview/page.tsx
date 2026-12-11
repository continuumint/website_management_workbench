import Link from "next/link";

import { GatewayPendingScreen } from "@/components/kit/availability-state";
import { getSession } from "@/server/session";

/**
 * L5 — operator overview. The overview has no wired projection: its panels
 * would each carry their own availability state from their owning service
 * (plan §4), and none is reachable until sign-in/confirmations land, so the
 * screen renders the blocked pending-session state and links to the operator
 * screens. No invented health numbers, no fake progress.
 */
export default function OverviewPage() {
  const session = getSession();
  return (
    <>
      <h1 className="text-display text-fg">Overview</h1>
      <p className="mt-control max-w-prose text-body text-fg">
        Pilot health, pending work and source-specific readiness, each panel sourced from its
        owning service. No projection is wired yet and no counts are shown ahead of authorized
        reads.
      </p>
      <GatewayPendingScreen screen="overview" reason={session.reason} />
      <nav aria-label="Operator screens" className="mt-card flex gap-control text-body">
        <Link href="/sites" className="text-accent underline decoration-dotted">
          Sites / assistant
        </Link>
        <Link href="/leads" className="text-accent underline decoration-dotted">
          Leads
        </Link>
        <Link href="/connections" className="text-accent underline decoration-dotted">
          Connections
        </Link>
        <Link href="/locales" className="text-accent underline decoration-dotted">
          Locales
        </Link>
        <Link href="/measurement" className="text-accent underline decoration-dotted">
          Measurement
        </Link>
      </nav>
    </>
  );
}
