import "server-only";

/**
 * L4, performance feature — server-side reads over the sealed data seam
 * (W-06 preview, contract v0.8). Read paths only: GEO observations behind
 * geoObservationList, content insights behind contentInsightList with
 * evidence join rows behind insightEvidenceForInsight, and enhancement
 * proposals behind enhancementProposalList. E-ANA-01 discipline: an
 * observation's status (cited / not-observed / unavailable / not-checked)
 * is the engine-recorded label and is never rendered as a zero or a score,
 * no aggregate is ever derived here, insight windows and confounder notes
 * render verbatim, evidence rows render per-row (kind + uuid) with no
 * derived count, and proposal acceptance is a human decision by design.
 */

import type { AuthorizedScope } from "@/types/gateway";
import type { EngineReadTransport } from "@/types/engine-transport";
import type {
  ContentInsight,
  EnhancementProposal,
  GEOObservation,
} from "@/gql/documents";
import { readEngineOperation } from "@/server/engine-read";
import type { FeatureRead } from "@/lib/read-outcome";
import {
  combineAvailabilities,
  engineOutcomeAvailability,
  recordedJson,
  recordedList,
} from "@/lib/read-outcome";
import { screenAvailability } from "@/lib/availability-mapping";

export type GeoObservationRowView = {
  observationUuid: string | null;
  queryCohort: string | null;
  locale: string | null;
  surface: string | null;
  /** Engine-recorded status label, rendered verbatim; never a zero or a score. */
  status: string | null;
  observedAt: string | null;
  citations: { recorded: boolean; values: readonly string[] };
  evidenceNotes: { recorded: boolean; raw: string | null };
  updatedAt: string | null;
};

export type InsightWindowView = {
  recorded: boolean;
  label: string | null;
};

export type InsightEvidenceRowView = {
  evidenceType: string | null;
  evidenceUuid: string | null;
};

export type ContentInsightRowView = {
  insightUuid: string | null;
  hypothesis: string | null;
  baseline: InsightWindowView;
  comparison: InsightWindowView;
  baselineContentVersionUuid: string | null;
  confounderNotes: { recorded: boolean; raw: string | null };
  evidence: ReadonlyArray<InsightEvidenceRowView> | null;
  updatedAt: string | null;
};

export type EnhancementProposalRowView = {
  proposalUuid: string | null;
  /** Engine-recorded proposal state; acceptance happens only via the human decision flow. */
  status: string | null;
  proposedText: string | null;
  limitations: { recorded: boolean; raw: string | null };
  insightUuid: string | null;
  baselineContentVersionUuid: string | null;
  targetContentVersionUuid: string | null;
  updatedAt: string | null;
};

export type GeoObservationsView = {
  rows: ReadonlyArray<GeoObservationRowView>;
  returnedRows: number;
};
export type ContentInsightsView = {
  rows: ReadonlyArray<ContentInsightRowView>;
  returnedRows: number;
};
export type EnhancementProposalsView = {
  rows: ReadonlyArray<EnhancementProposalRowView>;
  returnedRows: number;
};

export type PerformanceView = {
  observations: GeoObservationsView | null;
  insights: ContentInsightsView | null;
  proposals: EnhancementProposalsView | null;
};

/** No aggregate: a partial window renders as not recorded, never as zero. */
export function insightWindowFor(
  start: string | null,
  end: string | null,
): InsightWindowView {
  if (start === null || end === null) return { recorded: false, label: "not recorded" };
  return { recorded: true, label: `${start} — ${end}` };
}

export function observationViewFor(row: GEOObservation): GeoObservationRowView {
  return {
    observationUuid: row.observationUuid,
    queryCohort: row.queryCohort,
    locale: row.locale,
    surface: row.surface,
    status: row.status,
    observedAt: row.observedAt,
    citations: recordedList(row.citationRefs),
    evidenceNotes: recordedJson(row.evidenceNotes),
    updatedAt: row.updatedAt,
  };
}

export function insightViewFor(
  row: ContentInsight,
  evidence: ReadonlyArray<InsightEvidenceRowView> | null = null,
): ContentInsightRowView {
  return {
    insightUuid: row.insightUuid,
    hypothesis: row.hypothesis,
    baseline: insightWindowFor(row.baselineWindowStart, row.baselineWindowEnd),
    comparison: insightWindowFor(row.comparisonWindowStart, row.comparisonWindowEnd),
    baselineContentVersionUuid: row.baselineContentVersionUuid,
    confounderNotes: recordedJson(row.confounderNotes),
    evidence,
    updatedAt: row.updatedAt,
  };
}

export function proposalViewFor(row: EnhancementProposal): EnhancementProposalRowView {
  return {
    proposalUuid: row.proposalUuid,
    status: row.status,
    proposedText: row.proposedText,
    limitations: recordedJson(row.limitations),
    insightUuid: row.insightUuid,
    baselineContentVersionUuid: row.baselineContentVersionUuid,
    targetContentVersionUuid: row.targetContentVersionUuid,
    updatedAt: row.updatedAt,
  };
}

function emptyWhenNoRows(rows: ReadonlyArray<unknown> | null) {
  return rows === null || rows.length === 0
    ? screenAvailability("performance", { kind: "authorized-read-empty" })
    : null;
}

export async function readPerformanceView(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
}): Promise<FeatureRead<PerformanceView>> {
  const observationsOutcome = await readEngineOperation(() =>
    input.transport.readGeoObservationList({ siteUuid: input.scope.siteUuid }),
  );
  const insightsOutcome = await readEngineOperation(() =>
    input.transport.readContentInsightList({ siteUuid: input.scope.siteUuid }),
  );
  const proposalsOutcome = await readEngineOperation(() =>
    input.transport.readEnhancementProposalList({ siteUuid: input.scope.siteUuid }),
  );
  const insightUuids =
    insightsOutcome.status === "content"
      ? (insightsOutcome.data.contentInsightList?.contentInsightList ?? [])
          .map((row) => row.insightUuid)
          .filter((value): value is string => typeof value === "string" && value.length > 0)
      : [];
  const evidenceByInsight = new Map<string, ReadonlyArray<InsightEvidenceRowView> | null>();
  if (insightUuids.length > 0) {
    const evidenceOutcomes = await Promise.all(
      insightUuids.map((insightUuid) =>
        readEngineOperation(() =>
          input.transport.readInsightEvidenceForInsight({ insightUuid }),
        ),
      ),
    );
    for (let i = 0; i < insightUuids.length; i += 1) {
      const outcome = evidenceOutcomes[i];
      const insightUuid = insightUuids[i];
      if (insightUuid === undefined) continue;
      if (outcome === undefined || outcome.status !== "content") {
        evidenceByInsight.set(insightUuid, null);
        continue;
      }
      const rows = outcome.data.insightEvidenceForInsight ?? [];
      evidenceByInsight.set(
        insightUuid,
        rows.map((row) => ({
          evidenceType: row.evidenceType,
          evidenceUuid: row.evidenceUuid,
        })),
      );
    }
  }

  const observationRows =
    observationsOutcome.status === "content"
      ? observationsOutcome.data.geoObservationList?.geoObservationList ?? null
      : null;
  const insightRows =
    insightsOutcome.status === "content"
      ? insightsOutcome.data.contentInsightList?.contentInsightList ?? null
      : null;
  const proposalRows =
    proposalsOutcome.status === "content"
      ? proposalsOutcome.data.enhancementProposalList?.enhancementProposalList ?? null
      : null;

  const observationsAvailability =
    observationsOutcome.status !== "content"
      ? engineOutcomeAvailability("performance", observationsOutcome)
      : emptyWhenNoRows(observationRows);
  const insightsAvailability =
    insightsOutcome.status !== "content"
      ? engineOutcomeAvailability("performance", insightsOutcome)
      : emptyWhenNoRows(insightRows);
  const proposalsAvailability =
    proposalsOutcome.status !== "content"
      ? engineOutcomeAvailability("performance", proposalsOutcome)
      : emptyWhenNoRows(proposalRows);

  const observations =
    observationRows === null
      ? null
      : { rows: observationRows.map(observationViewFor), returnedRows: observationRows.length };
  const insights =
    insightRows === null
      ? null
      : {
          rows: insightRows.map((row) => {
            const uuid = row.insightUuid;
            const evidence =
              uuid !== null && uuid !== undefined && evidenceByInsight.has(uuid)
                ? evidenceByInsight.get(uuid) ?? null
                : null;
            return insightViewFor(row, evidence === undefined ? null : evidence);
          }),
          returnedRows: insightRows.length,
        };
  const proposals =
    proposalRows === null
      ? null
      : { rows: proposalRows.map(proposalViewFor), returnedRows: proposalRows.length };

  return {
    availability: combineAvailabilities([
      observationsAvailability,
      insightsAvailability,
      proposalsAvailability,
    ]),
    data:
      observations === null && insights === null && proposals === null
        ? null
        : { observations, insights, proposals },
  };
}
