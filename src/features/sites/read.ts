import "server-only";

/**
 * L4, sites feature — server-side read over the sealed data seam (W-01).
 *
 * Reads the pilot site and its siteReadiness from the pinned engine read
 * surface through the engine read transport port. The readiness surface decides
 * the operator-facing state, never a heuristic: an open gate renders
 * `blocked` with the gate name visible (plan §5.1) and is never worked
 * around. This module must stay server-side (tokens never reach browser
 * JavaScript, plan §6); nothing here dispatches on its own — the transport
 * is injected per call; the live transport is built in src/server.
 */

import type { AuthorizedScope } from "@/types/gateway";
import type { EngineReadTransport } from "@/types/engine-transport";
import { readEngineOperation } from "@/server/engine-read";
import type { FeatureRead } from "@/lib/read-outcome";
import type { SiteReadinessView } from "@/types/read-views";
import {
  combineAvailabilities,
  engineOutcomeAvailability,
  gateOpenAvailability,
  recordedList,
} from "@/lib/read-outcome";
import type { Availability } from "@/types/availability";

export type SitesView = {
  site: {
    siteUuid: string | null;
    tenantUuid: string | null;
    origin: string | null;
    allowedLocales: { recorded: boolean; values: readonly string[] };
    sourceLocale: string | null;
    authorityMode: string | null;
    activeConfigVersionUuid: string | null;
    revision: number | null;
    updatedBy: string | null;
    updatedAt: string | null;
  };
  /** `null` means the readiness read did not return a record, honestly. */
  readiness: SiteReadinessView | null;
};

export async function readSitesView(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
}): Promise<FeatureRead<SitesView>> {
  const siteOutcome = await readEngineOperation(() =>
    input.transport.readSite({ siteUuid: input.scope.siteUuid }),
  );

  if (siteOutcome.status !== "content") {
    return {
      availability: engineOutcomeAvailability("sites-assistant", siteOutcome),
      data: null,
    };
  }
  const siteRow = siteOutcome.data.site;
  if (siteRow === null) {
    return {
      availability: engineOutcomeAvailability("sites-assistant", { status: "empty" }),
      data: null,
    };
  }

  const readinessOutcome = await readEngineOperation(() =>
    input.transport.readSiteReadiness({ siteId: input.scope.siteUuid }),
  );
  const readinessRow =
    readinessOutcome.status === "content" ? readinessOutcome.data.siteReadiness : null;

  const gateAvailability = readinessRow
    ? gateOpenAvailability("sites-assistant", readinessRow.openGates)
    : null;
  // A readiness record that exists but reports no gates unblocks the banner;
  // a failed readiness read surfaces its own state alongside the site data.
  const readinessFailureAvailability =
    readinessOutcome.status === "unavailable" || readinessOutcome.status === "engine-error"
      ? engineOutcomeAvailability("sites-assistant", readinessOutcome)
      : null;

  const view: SitesView = {
    site: {
      siteUuid: siteRow.siteUuid,
      tenantUuid: siteRow.tenantUuid,
      origin: siteRow.origin,
      allowedLocales: recordedList(siteRow.allowedLocales),
      sourceLocale: siteRow.sourceLocale,
      authorityMode: siteRow.authorityMode,
      activeConfigVersionUuid: siteRow.activeConfigVersionUuid,
      revision: siteRow.revision,
      updatedBy: siteRow.updatedBy,
      updatedAt: siteRow.updatedAt,
    },
    readiness: readinessRow
      ? {
          configVersionState: readinessRow.configVersionState,
          marketingConnectionState: readinessRow.marketingConnectionState,
          intakeCertified: readinessRow.intakeCertified,
          openGates: readinessRow.openGates,
          expiredSessions: readinessRow.expiredSessions,
          pendingReconciliations: readinessRow.pendingReconciliations,
          openMonitoringEvents: readinessRow.openMonitoringEvents,
          recentFailedAttempts: readinessRow.recentFailedAttempts,
        }
      : null,
  };

  const availability: Availability | null = combineAvailabilities([
    gateAvailability,
    readinessFailureAvailability,
  ]);
  return { availability, data: view };
}
