import type {
  ContentInsightsView,
  EnhancementProposalsView,
  GeoObservationsView,
} from "@/features/performance/read";

/**
 * L4 — renderers for the W-06 preview performance reads (GEO observations,
 * content insights, enhancement proposals). The row views carry the
 * E-ANA-01 discipline; these panels just honor it: an observation renders
 * its engine-recorded status verbatim and never as a zero or a score, no
 * aggregate is derived, insight windows and confounder notes render
 * verbatim so paid/social confounders stay visibly attached, and the
 * evidence lineage column states the contract boundary instead of showing
 * an invented reference count (the v0.6 snapshot exposes no read for the
 * join rows). Proposal rows are read-only: acceptance is the signed-in
 * person's decision via the decision flow, and the panels offer no control.
 */

const EVIDENCE_LINEAGE_LABEL =
  "not exposed by the contract read — no evidence count is derived here";

export function GeoObservationsPanel({ view }: { view: GeoObservationsView }) {
  const caption = `${view.returnedRows} observation${view.returnedRows === 1 ? "" : "s"} returned by the authorized read; each status label is the engine-recorded value (cited, not-observed, unavailable, not-checked), never a numeric value.`;
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="performance-observations"
    >
      <table className="text-body text-fg">
        <caption className="text-meta text-fg-muted">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Observation</th>
            <th scope="col">Query cohort</th>
            <th scope="col">Locale</th>
            <th scope="col">Surface</th>
            <th scope="col">Status</th>
            <th scope="col">Observed at</th>
            <th scope="col">Citations</th>
            <th scope="col">Evidence notes</th>
          </tr>
        </thead>
        <tbody>
          {view.rows.map((row, index) => (
            <tr key={row.observationUuid ?? `row-${String(index)}`}>
              <td>{row.observationUuid ?? "not recorded"}</td>
              <td>{row.queryCohort ?? "not recorded"}</td>
              <td>{row.locale ?? "not recorded"}</td>
              <td>{row.surface ?? "not recorded"}</td>
              <td>{row.status ?? "not recorded"}</td>
              <td>{row.observedAt ?? "not recorded"}</td>
              <td>
                {row.citations.recorded && row.citations.values.length > 0
                  ? row.citations.values.join(", ")
                  : "no citation reference recorded"}
              </td>
              <td>
                {row.evidenceNotes.recorded ? row.evidenceNotes.raw : "not recorded"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </section>
  );
}

export function ContentInsightsPanel({ view }: { view: ContentInsightsView }) {
  const caption = `${view.returnedRows} insight${view.returnedRows === 1 ? "" : "s"} returned by the authorized read; windows and confounder notes render verbatim.`;
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="performance-insights"
    >
      <table className="text-body text-fg">
        <caption className="text-meta text-fg-muted">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Insight</th>
            <th scope="col">Hypothesis</th>
            <th scope="col">Baseline window</th>
            <th scope="col">Comparison window</th>
            <th scope="col">Evidence lineage</th>
            <th scope="col">Confounder notes</th>
          </tr>
        </thead>
        <tbody>
          {view.rows.map((row, index) => (
            <tr key={row.insightUuid ?? `row-${String(index)}`}>
              <td>{row.insightUuid ?? "not recorded"}</td>
              <td>{row.hypothesis ?? "not recorded"}</td>
              <td>{row.baseline.label ?? "not recorded"}</td>
              <td>{row.comparison.label ?? "not recorded"}</td>
              <td>
                {row.evidence === null
                  ? "no evidence rows recorded"
                  : row.evidence.length === 0
                    ? "no evidence rows recorded"
                    : row.evidence
                        .map(
                          (evidence) =>
                            `${evidence.evidenceType ?? "unknown kind"} — ${evidence.evidenceUuid ?? "unknown uuid"}`,
                        )
                        .join("; ")}
              </td>
              <td>
                {row.confounderNotes.recorded
                  ? row.confounderNotes.raw
                  : "no confounder notes recorded"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function EnhancementProposalsPanel({ view }: { view: EnhancementProposalsView }) {
  const caption = `${view.returnedRows} proposal${view.returnedRows === 1 ? "" : "s"} returned by the authorized read; rows are read-only, acceptance is the signed-in person's decision.`;
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="performance-proposals"
    >
      <table className="text-body text-fg">
        <caption className="text-meta text-fg-muted">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Proposal</th>
            <th scope="col">Decision status</th>
            <th scope="col">Proposed text</th>
            <th scope="col">Limitations</th>
            <th scope="col">Bound insight</th>
            <th scope="col">Baseline version</th>
            <th scope="col">Target version</th>
            <th scope="col">Updated at</th>
          </tr>
        </thead>
        <tbody>
          {view.rows.map((row, index) => (
            <tr key={row.proposalUuid ?? `row-${String(index)}`}>
              <td>{row.proposalUuid ?? "not recorded"}</td>
              <td>{row.status ?? "not recorded"}</td>
              <td>{row.proposedText ?? "not recorded"}</td>
              <td>
                {row.limitations.recorded ? row.limitations.raw : "no limitations recorded"}
              </td>
              <td>{row.insightUuid ?? "not recorded"}</td>
              <td>{row.baselineContentVersionUuid ?? "not recorded"}</td>
              <td>{row.targetContentVersionUuid ?? "not recorded"}</td>
              <td>{row.updatedAt ?? "not recorded"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
