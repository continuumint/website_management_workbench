import {
  type DecisionQueueView,
  type DocumentListView,
  type VersionLineageView,
} from "@/features/content/read";

/**
 * L4 — renderers for the W-03 preview content reads (documents, version
 * lineage, decision queue). The decision queue is display-only this phase:
 * the human-identity note renders as explicit prose and no control
 * dispatches anything; the phase-3 decision surface will hang off these
 * reads.
 */
export function ContentDocumentPanel({ view }: { view: DocumentListView }) {
  const caption = `${view.returnedRows} document${view.returnedRows === 1 ? "" : "s"} returned by the authorized read.`;
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="content-documents"
    >
      <table className="text-body text-fg">
        <caption className="text-meta text-fg-muted">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Document</th>
            <th scope="col">Type</th>
            <th scope="col">Slug</th>
            <th scope="col">Revision</th>
          </tr>
        </thead>
        <tbody>
          {view.rows.map((row, index) => (
            <tr key={row.documentUuid ?? `row-${String(index)}`}>
              <td>{row.title ?? "not recorded"}</td>
              <td>{row.documentType ?? "not recorded"}</td>
              <td>{row.slug ?? "not recorded"}</td>
              <td>{row.revision ?? "not recorded"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function ContentVersionLineagePanel({ view }: { view: VersionLineageView }) {
  const caption = `${view.returnedRows} version${view.returnedRows === 1 ? "" : "s"} in the lineage of document ${view.documentUuid}.`;
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="content-version-lineage"
    >
      <table className="text-body text-fg">
        <caption className="text-meta text-fg-muted">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Version</th>
            <th scope="col">Locale</th>
            <th scope="col">Content hash</th>
            <th scope="col">Source</th>
          </tr>
        </thead>
        <tbody>
          {view.rows.map((row, index) => (
            <tr key={row.versionUuid ?? `row-${String(index)}`}>
              <td>{row.versionNo ?? "not recorded"}</td>
              <td>{row.locale ?? "not recorded"}</td>
              <td>{row.contentHash ?? "not recorded"}</td>
              <td>
                {`${row.sourceType ?? "not recorded"} / ${row.sourceRef ?? "not recorded"}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function ContentDecisionQueuePanel({ view }: { view: DecisionQueueView }) {
  const caption = `${view.returnedRows} request${view.returnedRows === 1 ? "" : "s"} in the decision queue.`;
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="content-decision-queue"
    >
      {view.readiness && view.readiness.openGates.length > 0 ? (
        <p className="text-body text-warn">
          {`Review gates still open: ${view.readiness.openGates.join("; ")}. Content review
          stays blocked until they close.`}
        </p>
      ) : null}
      <p className="text-body text-fg-muted">{view.identityNote}</p>
      <table className="text-body text-fg">
        <caption className="text-meta text-fg-muted">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Subject</th>
            <th scope="col">Subject hash</th>
            <th scope="col">Status</th>
            <th scope="col">Requested by</th>
          </tr>
        </thead>
        <tbody>
          {view.rows.map((row, index) => (
            <tr key={row.requestUuid ?? `row-${String(index)}`}>
              <td>
                {`${row.subjectType ?? "not recorded"} / ${row.subjectUuid ?? "not recorded"}${
                  row.resolvedDecisionUuid === null
                    ? ""
                    : ` (resolved ${row.resolvedDecisionUuid})`
                }`}
              </td>
              <td>{row.subjectHash ?? "not recorded"}</td>
              <td>{row.status ?? "not recorded"}</td>
              <td>{row.requestedBy ?? "not recorded"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

