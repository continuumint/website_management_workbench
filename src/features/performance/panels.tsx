import { Panel } from "@/components/kit/panel";
import { RecordTable, type RecordColumn, type RecordRow } from "@/components/kit/record-table";
import type {
  ContentInsightRowView,
  ContentInsightsView,
  EnhancementProposalRowView,
  EnhancementProposalsView,
  GeoObservationRowView,
  GeoObservationsView,
} from "@/features/performance/read";

/**
 * L4 — renderers for the W-06 preview performance reads (GEO observations,
 * content insights, enhancement proposals). The row views carry the
 * E-ANA-01 discipline; these panels just honor it: an observation renders
 * its engine-recorded status verbatim and never as a zero or a score, no
 * aggregate is derived, insight windows and confounder notes render
 * verbatim so paid/social confounders stay visibly attached, and the
 * evidence lineage column renders per-row (kind + uuid) with no derived
 * count. Proposal rows are read-only: acceptance is the signed-in person's
 * decision via the decision flow, and the panels offer no control. Each
 * read is a titled panel over a record table; the table renders a missing
 * cell as not recorded.
 */

const OBSERVATION_COLUMNS: ReadonlyArray<RecordColumn> = [
  { key: "observation", header: "Observation" },
  { key: "queryCohort", header: "Query cohort" },
  { key: "locale", header: "Locale" },
  { key: "surface", header: "Surface" },
  { key: "status", header: "Status" },
  { key: "observedAt", header: "Observed at" },
  { key: "citations", header: "Citations" },
  { key: "evidenceNotes", header: "Evidence notes" },
];

const INSIGHT_COLUMNS: ReadonlyArray<RecordColumn> = [
  { key: "insight", header: "Insight" },
  { key: "hypothesis", header: "Hypothesis" },
  { key: "baseline", header: "Baseline window" },
  { key: "comparison", header: "Comparison window" },
  { key: "evidence", header: "Evidence lineage" },
  { key: "confounderNotes", header: "Confounder notes" },
];

const PROPOSAL_COLUMNS: ReadonlyArray<RecordColumn> = [
  { key: "proposal", header: "Proposal" },
  { key: "status", header: "Decision status" },
  { key: "proposedText", header: "Proposed text" },
  { key: "limitations", header: "Limitations" },
  { key: "insight", header: "Bound insight" },
  { key: "baselineVersion", header: "Baseline version" },
  { key: "targetVersion", header: "Target version" },
  { key: "updatedAt", header: "Updated at" },
];

function observationRow(row: GeoObservationRowView, index: number): RecordRow {
  return {
    id: row.observationUuid ?? `row-${String(index)}`,
    cells: {
      observation: row.observationUuid,
      queryCohort: row.queryCohort,
      locale: row.locale,
      surface: row.surface,
      status: row.status,
      observedAt: row.observedAt,
      citations:
        row.citations.recorded && row.citations.values.length > 0
          ? row.citations.values.join(", ")
          : "no citation reference recorded",
      evidenceNotes: row.evidenceNotes.recorded ? row.evidenceNotes.raw : null,
    },
  };
}

/** Contract v0.8 surface: each evidence row renders as "kind — uuid"; no count is derived. */
function evidenceLineage(row: ContentInsightRowView): string {
  if (row.evidence === null || row.evidence.length === 0) return "no evidence rows recorded";
  return row.evidence
    .map(
      (evidence) =>
        `${evidence.evidenceType ?? "unknown kind"} — ${evidence.evidenceUuid ?? "unknown uuid"}`,
    )
    .join("; ");
}

function insightRow(row: ContentInsightRowView, index: number): RecordRow {
  return {
    id: row.insightUuid ?? `row-${String(index)}`,
    cells: {
      insight: row.insightUuid,
      hypothesis: row.hypothesis,
      baseline: row.baseline.label,
      comparison: row.comparison.label,
      evidence: evidenceLineage(row),
      confounderNotes: row.confounderNotes.recorded
        ? row.confounderNotes.raw
        : "no confounder notes recorded",
    },
  };
}

function proposalRow(row: EnhancementProposalRowView, index: number): RecordRow {
  return {
    id: row.proposalUuid ?? `row-${String(index)}`,
    cells: {
      proposal: row.proposalUuid,
      status: row.status,
      proposedText: row.proposedText,
      limitations: row.limitations.recorded ? row.limitations.raw : "no limitations recorded",
      insight: row.insightUuid,
      baselineVersion: row.baselineContentVersionUuid,
      targetVersion: row.targetContentVersionUuid,
      updatedAt: row.updatedAt,
    },
  };
}

export function GeoObservationsPanel({ view }: { view: GeoObservationsView }) {
  const caption = `${view.returnedRows} observation${view.returnedRows === 1 ? "" : "s"} returned by the authorized read; each status label is the engine-recorded value (cited, not-observed, unavailable, not-checked), never a numeric value.`;
  return (
    <div data-testid="performance-observations">
      <Panel title="GEO observations">
        <RecordTable
          caption={caption}
          columns={OBSERVATION_COLUMNS}
          rows={view.rows.map(observationRow)}
        />
      </Panel>
    </div>
  );
}

export function ContentInsightsPanel({ view }: { view: ContentInsightsView }) {
  const caption = `${view.returnedRows} insight${view.returnedRows === 1 ? "" : "s"} returned by the authorized read; windows and confounder notes render verbatim.`;
  return (
    <div data-testid="performance-insights">
      <Panel title="Content insights">
        <RecordTable
          caption={caption}
          columns={INSIGHT_COLUMNS}
          rows={view.rows.map(insightRow)}
        />
      </Panel>
    </div>
  );
}

export function EnhancementProposalsPanel({ view }: { view: EnhancementProposalsView }) {
  const caption = `${view.returnedRows} proposal${view.returnedRows === 1 ? "" : "s"} returned by the authorized read; rows are read-only, acceptance is the signed-in person's decision.`;
  return (
    <div data-testid="performance-proposals">
      <Panel title="Enhancement proposals">
        <RecordTable
          caption={caption}
          columns={PROPOSAL_COLUMNS}
          rows={view.rows.map(proposalRow)}
        />
      </Panel>
    </div>
  );
}
