import "server-only";

/**
 * L4, assistant feature — server-side read of the operator setup surface
 * (plan §5.1; W-01).
 *
 * Reads the pilot site, its assistant configuration versions
 * (assistantConfigVersionsBySite) and its siteReadiness through the engine
 * read transport port. The rendered setup fields come only from the typed
 * snapshot shapes; plan §5.1 items the confirmed read surface does not
 * carry (contact purpose, abuse controls, evaluation result, fallback
 * route) are listed as explicit surface gaps, never zero and never a
 * working-looking control. Enablement is never shown as available: open
 * readiness gates render `blocked` naming each gate and its owner.
 */

import type { AuthorizedScope } from "@/types/gateway";
import type { EngineReadTransport } from "@/types/engine-transport";
import type { AssistantConfigVersion, Site } from "@/gql/documents";
import type { SiteReadinessView } from "@/types/read-views";
import { readEngineOperation } from "@/server/engine-read";
import type { FeatureRead } from "@/lib/read-outcome";
import {
  combineAvailabilities,
  engineOutcomeAvailability,
  gateOpenAvailability,
  recordedJson,
  recordedList,
} from "@/lib/read-outcome";
import type { Availability } from "@/types/availability";

export type AssistantSetupView = {
  site: {
    siteUuid: string | null;
    origin: string | null;
    activeConfigVersionUuid: string | null;
  };
  versionRows: ReadonlyArray<{
    configVersionUuid: string | null;
    versionNo: number | null;
    status: string | null;
    approvedAt: string | null;
    approvedBy: string | null;
  }>;
  versionsRecorded: boolean;
  /**
   * The configuration version the site names as active. `null` when the
   * surface does not name one or the versions read returned no matching
   * row; rendered honestly, not as zero.
   */
  activeVersion: AssistantConfigSurfaceView | null;
  readiness: SiteReadinessView | null;
};

/** One §5.1 item the pinned read surface does not carry, stated honestly. */
export type SurfaceGap = { item: string; note: string };

export type AssistantConfigSurfaceView = {
  configVersionUuid: string | null;
  versionNo: number | null;
  status: string | null;
  approvedAt: string | null;
  approvedBy: string | null;
  /** Approved public knowledge (knowledgeScope), if the version records it. */
  approvedKnowledge: { recorded: boolean; raw: string | null };
  /** AI disclosure, if the version records it. */
  aiDisclosure: { recorded: boolean; raw: string | null };
  /** Supported locales, from the site record. */
  supportedLocales: { recorded: boolean; values: readonly string[] };
  sourceLocale: string | null;
  /** Minimal lead fields, if the version records them. */
  allowedLeadFields: { recorded: boolean; values: readonly string[] };
  /** Retention / contact policy version and session expiry policy. */
  retentionContactPolicy: {
    consentPolicyVersion: string | null;
    sessionExpiryPolicy: { recorded: boolean; raw: string | null };
  };
  /** Model / provider terms. Optional members may be unrecorded. */
  modelProviderTerms: {
    modelProvider: string | null;
    modelName: string | null;
    modelTermsVersion: string | null;
  };
  missingFromSurface: ReadonlyArray<SurfaceGap>;
};

/**
 * Plan §5.1 items with no confirmed field on the pinned snapshot's
 * assistant config read surface. They are surfaced as gaps awaiting a
 * confirmed surface; no value is invented for them.
 */
export const ASSISTANT_SETUP_SURFACE_GAPS: ReadonlyArray<SurfaceGap> = [
  {
    item: "Contact purpose",
    note: "The confirmed assistant-config read surface does not carry a contact-purpose field; no value is invented until the surface confirms it.",
  },
  {
    item: "Abuse controls",
    note: "The confirmed assistant-config read surface does not carry abuse-control fields; no value is invented until the surface confirms it.",
  },
  {
    item: "Evaluation result",
    note: "The confirmed assistant-config read surface does not carry an evaluation-result field; enablement is not evaluated from this screen.",
  },
  {
    item: "Fallback contact route",
    note: "The confirmed assistant-config read surface does not carry a fallback contact route; no value is invented until the surface confirms it.",
  },
];

function surfaceViewFor(
  site: Site,
  version: AssistantConfigVersion | null,
): AssistantConfigSurfaceView {
  return {
    configVersionUuid: version?.configVersionUuid ?? null,
    versionNo: version?.versionNo ?? null,
    status: version?.status ?? null,
    approvedAt: version?.approvedAt ?? null,
    approvedBy: version?.approvedBy ?? null,
    approvedKnowledge: recordedJson(version?.knowledgeScope ?? null),
    aiDisclosure: recordedJson(version?.disclosure ?? null),
    supportedLocales: recordedList(site.allowedLocales),
    sourceLocale: site.sourceLocale,
    allowedLeadFields: recordedList(version?.allowedLeadFields ?? null),
    retentionContactPolicy: {
      consentPolicyVersion: version?.consentPolicyVersion ?? null,
      sessionExpiryPolicy: recordedJson(version?.sessionExpiryPolicy ?? null),
    },
    modelProviderTerms: {
      modelProvider: version?.modelProvider ?? null,
      modelName: version?.modelName ?? null,
      modelTermsVersion: version?.modelTermsVersion ?? null,
    },
    missingFromSurface: ASSISTANT_SETUP_SURFACE_GAPS,
  };
}

export async function readAssistantSetup(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
}): Promise<FeatureRead<AssistantSetupView>> {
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

  const versionsOutcome = await readEngineOperation(() =>
    input.transport.readAssistantConfigVersions({ siteUuid: input.scope.siteUuid }),
  );
  const versionRows =
    versionsOutcome.status === "content"
      ? versionsOutcome.data.assistantConfigVersionsBySite?.assistantConfigVersionList ?? null
      : null;
  const activeVersionRow =
    versionRows?.find((row) => row.configVersionUuid === siteRow.activeConfigVersionUuid) ??
    null;

  const readinessOutcome = await readEngineOperation(() =>
    input.transport.readSiteReadiness({ siteId: input.scope.siteUuid }),
  );
  const readinessRow =
    readinessOutcome.status === "content" ? readinessOutcome.data.siteReadiness : null;

  const gateAvailability = readinessRow
    ? gateOpenAvailability("sites-assistant", readinessRow.openGates)
    : null;
  const partialFailureAvailability = combineAvailabilities(
    [versionsOutcome, readinessOutcome].map((outcome) =>
      outcome.status === "unavailable" || outcome.status === "engine-error"
        ? engineOutcomeAvailability("sites-assistant", outcome)
        : null,
    ),
  );

  const view: AssistantSetupView = {
    site: {
      siteUuid: siteRow.siteUuid,
      origin: siteRow.origin,
      activeConfigVersionUuid: siteRow.activeConfigVersionUuid,
    },
    versionRows: (versionRows ?? []).map((row) => ({
      configVersionUuid: row.configVersionUuid,
      versionNo: row.versionNo,
      status: row.status,
      approvedAt: row.approvedAt,
      approvedBy: row.approvedBy,
    })),
    versionsRecorded: versionRows !== null,
    activeVersion:
      versionRows !== null ? surfaceViewFor(siteRow, activeVersionRow) : null,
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
    partialFailureAvailability,
  ]);
  return { availability, data: view };
}
