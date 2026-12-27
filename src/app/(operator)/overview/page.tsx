import Link from "next/link";

import { AvailabilityNotice, GatewayPendingScreen } from "@/components/kit/availability-state";
import { ScreenHeader } from "@/components/kit/screen-header";

import { requireScreenKind } from "@/server/capability-guards";
import { getSession, screenHoldReason } from "@/server/session";

const CHANGE_TENANT_LINK =
  "rounded-card px-control py-tight text-accent underline decoration-dotted hover:bg-accent-soft";

export default async function OverviewPage() {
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
        eyebrow="Lead pilot"
        title="Overview"
        purpose="Pilot health, pending work and source-specific readiness, each panel sourced from its owning service. No projection is wired yet and no counts are shown ahead of authorized reads."
      />
      {session.status === "signed-in" && session.tenant !== null ? (
        <p className="mt-card max-w-prose text-body text-fg">
          Working in tenant <span className="font-mono text-meta">{session.tenant}</span>.{" "}
          <Link href="/scope" className={CHANGE_TENANT_LINK}>
            Change tenant
          </Link>
        </p>
      ) : null}
      <GatewayPendingScreen screen="overview" reason={screenHoldReason(session)} />
    </>
  );
}
