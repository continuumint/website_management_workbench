import type { ReactNode } from "react";

import { AvailabilityNotice } from "@/components/kit/availability-state";
import { DescriptionList } from "@/components/kit/description-list";
import { EmptyState } from "@/components/kit/empty-state";
import { Panel } from "@/components/kit/panel";
import { screenAvailability, type AvailabilityScreen } from "@/lib/availability-mapping";
import type { FeatureRead } from "@/lib/read-outcome";
import { resolveSessionScope, type SessionScopeResolution } from "@/server/gateway-scope";
import { signedInEngineReadTransport, type LiveEngineReadTransport } from "@/server/live-engine-transport";
import { screenHoldReason, type Session } from "@/server/session";
import type { Availability } from "@/types/availability";
import type { AuthorizedScope } from "@/types/gateway";
import type { SiteReadinessView } from "@/types/read-views";

type UnresolvedScope = Exclude<SessionScopeResolution, AuthorizedScope>;

function Notice({ availability }: { availability: Availability }) {
  return (
    <div className="mt-card max-w-prose">
      <AvailabilityNotice code={availability.code} detail={availability.detail} />
    </div>
  );
}

/** The blocked state of a screen whose read is withheld before any engine call. */
function WithheldRead({ screen, reason }: { screen: AvailabilityScreen; reason: string }) {
  const withheld = screenAvailability(screen, { kind: "gateway-confirmation-pending" });
  if (withheld === null) {
    throw new Error(
      `Screen "${screen}" must map the gateway-confirmation-pending trigger; a withheld screen may never render as content.`,
    );
  }
  return <Notice availability={{ code: withheld.code, detail: reason }} />;
}

function ScopeNotice({ screen, scope }: { screen: AvailabilityScreen; scope: UnresolvedScope }) {
  if (scope.status === "no-site") {
    return <Notice availability={{ code: "not-connected", detail: scope.reason }} />;
  }
  if (scope.status === "no-scope") {
    return <Notice availability={{ code: "permission-denied", detail: scope.reason }} />;
  }
  if (scope.status === "unavailable") {
    return <Notice availability={{ code: "not-available", detail: scope.reason }} />;
  }
  return <WithheldRead screen={screen} reason={scope.reason} />;
}

/**
 * The body of an operator screen read live from the engine: the withheld
 * state while there is no session, no engine route or no authorized site;
 * otherwise the feature read's own availability beside the data it returned.
 */
export async function engineReadScreen<T>(input: {
  screen: AvailabilityScreen;
  session: Session;
  read: (input: { scope: AuthorizedScope; transport: LiveEngineReadTransport }) => Promise<FeatureRead<T>>;
  render: (data: T) => ReactNode;
}): Promise<ReactNode> {
  const { screen, session } = input;
  if (session.status !== "signed-in") {
    return <WithheldRead screen={screen} reason={screenHoldReason(session)} />;
  }
  const live = await signedInEngineReadTransport();
  if ("reason" in live) {
    return <WithheldRead screen={screen} reason={live.reason} />;
  }
  const scope = await resolveSessionScope(session);
  if (scope.status !== "authorized") {
    return <ScopeNotice screen={screen} scope={scope} />;
  }
  const read = await input.read({ scope, transport: live.transport });
  return (
    <>
      {read.availability === null ? null : <Notice availability={read.availability} />}
      {read.data === null ? null : input.render(read.data)}
    </>
  );
}

/** The siteReadiness record of a site as the engine returned it; no record is stated, never shown as ready. */
export function SiteReadinessPanel({
  readiness,
  className,
}: {
  readiness: SiteReadinessView | null;
  className?: string;
}) {
  if (readiness === null) {
    return (
      <Panel title="Readiness" className={className}>
        <EmptyState
          title="No readiness record"
          explanation="The readiness read returned no record for this site, so no gate, certification or counter is shown."
        />
      </Panel>
    );
  }
  return (
    <Panel title="Readiness" eyebrow="Website Engine" className={className}>
      <DescriptionList
        items={[
          { term: "Config version state", detail: readiness.configVersionState },
          { term: "Marketing connection state", detail: readiness.marketingConnectionState },
          {
            term: "Intake certified",
            detail:
              readiness.intakeCertified === null
                ? null
                : readiness.intakeCertified
                  ? "certified"
                  : "not certified",
          },
          {
            term: "Open gates",
            detail: readiness.openGates.length === 0 ? "none" : readiness.openGates.join(", "),
          },
          { term: "Expired sessions", detail: readiness.expiredSessions },
          { term: "Pending reconciliations", detail: readiness.pendingReconciliations },
          { term: "Open monitoring events", detail: readiness.openMonitoringEvents },
          { term: "Recent failed attempts", detail: readiness.recentFailedAttempts },
        ]}
      />
    </Panel>
  );
}
