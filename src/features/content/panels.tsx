import { Panel } from "@/components/kit/panel";
import { RecordTable, type RecordColumn } from "@/components/kit/record-table";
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

const DOCUMENT_COLUMNS: ReadonlyArray<RecordColumn> = [
  { key: "document", header: "Document" },
  { key: "type", header: "Type" },
  { key: "slug", header: "Slug" },
  { key: "revision", header: "Revision" },
];

const VERSION_COLUMNS: ReadonlyArray<RecordColumn> = [
  { key: "version", header: "Version" },
  { key: "locale", header: "Locale" },
  { key: "hash", header: "Content hash" },
  { key: "source", header: "Source" },
];

const DECISION_COLUMNS: ReadonlyArray<RecordColumn> = [
  { key: "subject", header: "Subject" },
  { key: "hash", header: "Subject hash" },
  { key: "status", header: "Status" },
  { key: "requestedBy", header: "Requested by" },
];

export function ContentDocumentPanel({ view }: { view: DocumentListView }) {
  const caption = `${view.returnedRows} document${view.returnedRows === 1 ? "" : "s"} returned by the authorized read.`;
  return (
    <div data-testid="content-documents">
      <Panel title="Content documents">
        <RecordTable
          caption={caption}
          columns={DOCUMENT_COLUMNS}
          rows={view.rows.map((row, index) => ({
            id: row.documentUuid ?? `row-${String(index)}`,
            cells: {
              document: row.title,
              type: row.documentType,
              slug: row.slug,
              revision: row.revision,
            },
          }))}
        />
      </Panel>
    </div>
  );
}

export function ContentVersionLineagePanel({ view }: { view: VersionLineageView }) {
  const caption = `${view.returnedRows} version${view.returnedRows === 1 ? "" : "s"} in the lineage of document ${view.documentUuid}.`;
  return (
    <div data-testid="content-version-lineage">
      <Panel title="Version lineage">
        <RecordTable
          caption={caption}
          columns={VERSION_COLUMNS}
          rows={view.rows.map((row, index) => ({
            id: row.versionUuid ?? `row-${String(index)}`,
            cells: {
              version: row.versionNo,
              locale: row.locale,
              hash: row.contentHash,
              source: `${row.sourceType ?? "not recorded"} / ${row.sourceRef ?? "not recorded"}`,
            },
          }))}
        />
      </Panel>
    </div>
  );
}

export function ContentDecisionQueuePanel({ view }: { view: DecisionQueueView }) {
  const caption = `${view.returnedRows} request${view.returnedRows === 1 ? "" : "s"} in the decision queue.`;
  return (
    <div data-testid="content-decision-queue">
      <Panel title="Decision queue">
        {view.readiness && view.readiness.openGates.length > 0 ? (
          <p className="mb-control max-w-prose text-body text-warn">
            {`Review gates still open: ${view.readiness.openGates.join("; ")}. Content review
            stays blocked until they close.`}
          </p>
        ) : null}
        <p className="mb-card max-w-prose text-body text-fg-muted">{view.identityNote}</p>
        <RecordTable
          caption={caption}
          columns={DECISION_COLUMNS}
          rows={view.rows.map((row, index) => ({
            id: row.requestUuid ?? `row-${String(index)}`,
            cells: {
              subject: `${row.subjectType ?? "not recorded"} / ${row.subjectUuid ?? "not recorded"}${
                row.resolvedDecisionUuid === null ? "" : ` (resolved ${row.resolvedDecisionUuid})`
              }`,
              hash: row.subjectHash,
              status: row.status,
              requestedBy: row.requestedBy,
            },
          }))}
        />
      </Panel>
    </div>
  );
}
