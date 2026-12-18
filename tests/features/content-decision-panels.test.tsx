import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { FICTIONAL_DECISION_REQUESTS } from "../fixtures/engine-transport.fixture";
import type { DecisionRequest } from "@/gql/documents";
import type { DecisionQueueView, DecisionRowView } from "@/features/content/read";
import {
  ContentDecisionQueuePanel,
  decisionResult,
  type DecisionResultView,
  decisionResultPath,
  DecisionOutcomeNotice,
} from "@/features/content/panels";
import { pendingRowBinding, type DecisionOutcome } from "@/types/content-decision";

const [PENDING, DECIDED] = FICTIONAL_DECISION_REQUESTS as [DecisionRequest, DecisionRequest];
const decideAction = (): Promise<void> => Promise.resolve();

function decisionRow(source: DecisionRequest): DecisionRowView {
  return {
    requestUuid: source.requestUuid,
    subjectType: source.subjectType,
    subjectUuid: source.subjectUuid,
    subjectHash: source.subjectHash,
    requestType: source.requestType,
    requestedBy: source.requestedBy,
    status: source.status,
    resolvedDecisionUuid: source.resolvedDecisionUuid,
    revision: source.revision,
    binding: pendingRowBinding(source),
    updatedAt: source.updatedAt,
  };
}

function queueFor(rows: readonly DecisionRequest[]): DecisionQueueView {
  return { rows: rows.map(decisionRow), returnedRows: rows.length, identityNote: "note", readiness: null };
}

function queueHtml(view: DecisionQueueView, outcome: DecisionResultView | null = null): string {
  return renderToString(
    <ContentDecisionQueuePanel view={view} outcome={outcome} decideAction={decideAction} />,
  );
}

const NOT_RECORDED = {
  result: "not-recorded",
  message: "Nothing was recorded.",
  form: "decision",
  request: "request-fictional-0001",
  revision: "1",
};

describe("the decision queue panel", () => {
  it("renders no decision control on a decided row", () => {
    const html = queueHtml(queueFor([DECIDED]));
    expect(html).not.toContain("<form");
    expect(html).not.toContain("<button");
    expect(html).toContain("approved (decision decision-fictional-0001): no decision control");
  });

  it("shows the pinned hash and revision before two submit buttons, with nothing preselected", () => {
    const html = queueHtml(queueFor([PENDING]));
    const shown = html.indexOf("Subject hash sha256-fictional-subject-0001 · revision 1");
    expect(shown).toBeGreaterThan(-1);
    expect(html.indexOf('value="approve"')).toBeGreaterThan(shown);
    expect(html.indexOf('value="reject"')).toBeGreaterThan(shown);
    expect(html.match(/<button type="submit"/g)).toHaveLength(2);
    expect(html).toMatch(/<form[^>]*\saction=/);
    expect(html).toContain('name="requestUuid" value="request-fictional-0001"');
    expect(html).toContain('name="subjectHash" value="sha256-fictional-subject-0001"');
    expect(html).toContain('name="expectedRevision" value="1"');
    expect(html).not.toMatch(/\schecked(=|\s|>)/i);
    expect(html).not.toMatch(/\sselected(=|\s|>)/i);
    expect(html).not.toMatch(/autofocus/i);
    expect(html).not.toMatch(/type="(?:radio|checkbox)"/);
  });

  it("offers the row's form as the retry only after a not-recorded outcome at the same revision", () => {
    expect(queueHtml(queueFor([PENDING]), decisionResult(NOT_RECORDED))).toContain("Approve again");
    expect(queueHtml(queueFor([PENDING]), decisionResult(NOT_RECORDED))).toContain("Reject again");
    const changed = decisionResult({ ...NOT_RECORDED, revision: "2" });
    expect(queueHtml(queueFor([PENDING]), changed)).not.toContain("again");
    const stale = decisionResult({ ...NOT_RECORDED, result: "stale" });
    expect(queueHtml(queueFor([PENDING]), stale)).not.toContain("again");
    const decidedRow = queueHtml(queueFor([DECIDED]), decisionResult({ ...NOT_RECORDED, request: "request-fictional-0002" }));
    expect(decidedRow).not.toContain("again");
    expect(decidedRow).not.toContain("<form");
  });
});

describe("the outcome notice", () => {
  const outcome = (result: string, message = "Message.") =>
    decisionResult({ result, message, form: "decision" });

  it("renders a recorded or already-decided outcome as a status", () => {
    const recorded = renderToString(<DecisionOutcomeNotice outcome={outcome("recorded")} />);
    expect(recorded).toContain('role="status"');
    expect(recorded).toContain("text-success");
    expect(recorded).toContain("Message.");
    const already = renderToString(<DecisionOutcomeNotice outcome={outcome("already-decided")} />);
    expect(already).toContain('role="status"');
    expect(already).toContain("text-fg-muted");
  });

  it.each(["not-recorded", "stale", "forbidden", "unknown", "not-sent"])(
    "renders a %s outcome as an alert",
    (kind) => {
      const html = renderToString(<DecisionOutcomeNotice outcome={outcome(kind)} />);
      expect(html).toContain('role="alert"');
      expect(html).toContain("text-danger");
    },
  );

  it("renders nothing without a decision outcome", () => {
    expect(renderToString(<DecisionOutcomeNotice outcome={null} />)).toBe("");
    expect(decisionResult({ result: "recorded", message: "x", form: "reset" })).toBeNull();
    expect(decisionResult({ result: "ok", message: "x", form: "decision" })).toBeNull();
    expect(decisionResult({ message: "x", form: "decision" })).toBeNull();
  });

  it("round-trips an outcome through the page query", () => {
    const binding = pendingRowBinding(PENDING);
    if (binding === null) throw new Error("the fictional pending row must carry a binding");
    const notRecorded: DecisionOutcome = {
      kind: "not-recorded",
      requestUuid: binding.requestUuid,
      revision: binding.expectedRevision,
      message: "Try again.",
    };
    const url = new URL(decisionResultPath(notRecorded), "http://console.test");
    expect(url.pathname).toBe("/content");
    expect(decisionResult(Object.fromEntries(url.searchParams))).toEqual({
      kind: "not-recorded",
      message: "Try again.",
      request: "request-fictional-0001",
      revision: "1",
    });
    const notSent: DecisionOutcome = { kind: "not-sent", reason: "no-session", message: "None." };
    const sent = new URL(decisionResultPath(notSent), "http://console.test");
    expect(decisionResult(Object.fromEntries(sent.searchParams))).toEqual({
      kind: "not-sent",
      message: "None.",
      request: null,
      revision: null,
    });
  });
});
