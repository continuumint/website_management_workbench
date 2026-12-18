import type { ReactNode } from "react";

import { Panel } from "@/components/kit/panel";
import { RecordTable, type RecordColumn } from "@/components/kit/record-table";
import {
  type DecisionQueueView,
  type DecisionRowView,
  type DocumentListView,
  type VersionLineageView,
} from "@/features/content/read";
import {
  DECISION_FORM,
  type DecisionBinding,
  type DecisionOutcome,
  isDecisionOutcomeKind,
} from "@/types/content-decision";

/**
 * L4 — renderers for the content reads (documents, version lineage, decision
 * queue). A pending decision row carries the form that records the decision
 * under the signed-in person, with the pinned hash and revision before its
 * two submit buttons and nothing preselected; a row that is not pending
 * renders no control.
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
  { key: "decision", header: "Decision" },
];

const DECISION_RESULT_FORM = "decision";
const DECIDE_BUTTON =
  "rounded-full border border-border bg-surface px-control py-tight font-mono text-meta leading-5 text-fg hover:bg-accent-soft";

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

/** The query the content page carries after a decision form was submitted. */
export type DecisionResultParams = {
  result?: string;
  message?: string;
  form?: string;
  request?: string;
  /** The revision a not-recorded attempt sent; the row's form is its retry only while the row still pins it. */
  revision?: string;
};

export type DecisionResultView = {
  kind: DecisionOutcome["kind"];
  message: string;
  request: string | null;
  revision: string | null;
};

export function decisionResult(params: DecisionResultParams): DecisionResultView | null {
  const { result } = params;
  if (params.form !== DECISION_RESULT_FORM || result === undefined || !isDecisionOutcomeKind(result)) {
    return null;
  }
  return {
    kind: result,
    message: params.message ?? "",
    request: params.request ?? null,
    revision: params.revision ?? null,
  };
}

/** Where a decision action sends the browser: the same page, with the outcome in the query. */
export function decisionResultPath(outcome: DecisionOutcome): string {
  const query = new URLSearchParams({
    result: outcome.kind,
    message: outcome.message,
    form: DECISION_RESULT_FORM,
  });
  if ("requestUuid" in outcome) query.set("request", outcome.requestUuid);
  if (outcome.kind === "not-recorded") query.set("revision", String(outcome.revision));
  return `/content?${query.toString()}`;
}

export function DecisionOutcomeNotice({ outcome }: { outcome: DecisionResultView | null }): ReactNode {
  if (outcome === null) return null;
  const settled = outcome.kind === "recorded" || outcome.kind === "already-decided";
  const tone = outcome.kind === "recorded" ? "text-success" : settled ? "text-fg-muted" : "text-danger";
  return (
    <p
      role={settled ? "status" : "alert"}
      className={`mt-card max-w-prose text-body ${tone}`}
    >
      {outcome.message}
    </p>
  );
}

type DecideAction = (formData: FormData) => Promise<void>;

function DecisionControl({
  row,
  retry,
  decideAction,
}: {
  row: DecisionRowView;
  /** The last attempt on this row was not recorded and the row is unchanged. */
  retry: boolean;
  decideAction: DecideAction;
}) {
  if (row.binding === null) {
    const resolved = row.resolvedDecisionUuid === null ? "" : ` (decision ${row.resolvedDecisionUuid})`;
    return (
      <span className="font-mono text-meta text-fg-muted">{`${row.status ?? "Status not recorded"}${resolved}: no decision control`}</span>
    );
  }
  return <DecisionForm binding={row.binding} retry={retry} decideAction={decideAction} />;
}

function DecisionForm({
  binding,
  retry,
  decideAction,
}: {
  binding: DecisionBinding;
  retry: boolean;
  decideAction: DecideAction;
}) {
  return (
    <form method="post" action={decideAction} className="flex flex-col gap-tight">
      <input type="hidden" name={DECISION_FORM.requestUuid} value={binding.requestUuid} />
      <input type="hidden" name={DECISION_FORM.subjectHash} value={binding.subjectHash} />
      <input type="hidden" name={DECISION_FORM.expectedRevision} value={binding.expectedRevision} />
      <p className="font-mono text-meta text-fg-muted">{`Subject hash ${binding.subjectHash} · revision ${binding.expectedRevision}`}</p>
      <div className="flex flex-wrap gap-tight">
        <button type="submit" name={DECISION_FORM.action} value="approve" className={DECIDE_BUTTON}>
          {retry ? "Approve again" : "Approve"}
        </button>
        <button type="submit" name={DECISION_FORM.action} value="reject" className={DECIDE_BUTTON}>
          {retry ? "Reject again" : "Reject"}
        </button>
      </div>
    </form>
  );
}

export function ContentDecisionQueuePanel({
  view,
  outcome,
  decideAction,
}: {
  view: DecisionQueueView;
  outcome: DecisionResultView | null;
  decideAction: DecideAction;
}) {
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
          rows={view.rows.map((row, index) => {
            // The row's form is the retry of a not-recorded attempt exactly
            // while the row still pins what that attempt sent.
            const retry =
              outcome?.kind === "not-recorded" &&
              outcome.request === row.requestUuid &&
              row.binding !== null &&
              outcome.revision === String(row.binding.expectedRevision);
            return {
              id: row.requestUuid ?? `row-${String(index)}`,
              cells: {
                subject: `${row.subjectType ?? "not recorded"} / ${row.subjectUuid ?? "not recorded"}${
                  row.resolvedDecisionUuid === null ? "" : ` (resolved ${row.resolvedDecisionUuid})`
                }`,
                hash: row.subjectHash,
                status: row.status,
                requestedBy: row.requestedBy,
                decision: <DecisionControl row={row} retry={retry} decideAction={decideAction} />,
              },
            };
          })}
        />
      </Panel>
    </div>
  );
}
