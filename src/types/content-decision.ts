import type { DecisionRequest } from "@/gql/documents";

/**
 * The request binding a content decision is sent with, the command that
 * carries it, and the one outcome of one attempt.
 *
 * A decision travels with the binding an engine row pinned while it was
 * pending: request uuid, subject hash and revision. The three are distinct
 * branded values that only the two parse functions below create — one from a
 * pending engine row (what a form carries), one from submitted form data
 * (what the server sends) — so no caller assembles a binding by hand and a
 * row that is not pending never yields one.
 */

declare const bindingBrand: unique symbol;

type Branded<Brand, Value> = Value & { readonly [bindingBrand]: Brand };

export type RequestUuid = Branded<"RequestUuid", string>;
export type SubjectHash = Branded<"SubjectHash", string>;
export type ExpectedRevision = Branded<"ExpectedRevision", number>;

export type DecisionBinding = {
  requestUuid: RequestUuid;
  subjectHash: SubjectHash;
  expectedRevision: ExpectedRevision;
};

export type DecisionAction = "approve" | "reject";

export type DecisionCommand = { action: DecisionAction; binding: DecisionBinding };

/** The form field names a decision form carries and the server parses. */
export const DECISION_FORM = {
  action: "action",
  requestUuid: "requestUuid",
  subjectHash: "subjectHash",
  expectedRevision: "expectedRevision",
} as const;

/** The engine status of a request that still awaits a decision. */
export const DECISION_PENDING = "pending";

function binding(
  uuid: unknown,
  hash: unknown,
  revision: unknown,
): DecisionBinding | null {
  const requestUuid = typeof uuid === "string" && uuid !== "" ? uuid : null;
  const subjectHash = typeof hash === "string" && hash !== "" ? hash : null;
  const expectedRevision =
    typeof revision === "number" && Number.isSafeInteger(revision) && revision >= 0
      ? revision
      : null;
  if (requestUuid === null || subjectHash === null || expectedRevision === null) return null;
  return {
    requestUuid: requestUuid as RequestUuid,
    subjectHash: subjectHash as SubjectHash,
    expectedRevision: expectedRevision as ExpectedRevision,
  };
}

/** The binding of an engine row while it is pending; any other row has none. */
export function pendingRowBinding(row: DecisionRequest): DecisionBinding | null {
  if (row.status !== DECISION_PENDING) return null;
  return binding(row.requestUuid, row.subjectHash, row.revision);
}

/** The decision a submitted form asks for; null when the form is not a complete decision. */
export function parseDecisionCommand(form: FormData): DecisionCommand | null {
  const action = form.get(DECISION_FORM.action);
  if (action !== "approve" && action !== "reject") return null;
  const revision = form.get(DECISION_FORM.expectedRevision);
  const parsed = binding(
    form.get(DECISION_FORM.requestUuid),
    form.get(DECISION_FORM.subjectHash),
    typeof revision === "string" && /^[0-9]+$/.test(revision) ? Number(revision) : null,
  );
  return parsed === null ? null : { action, binding: parsed };
}

/**
 * The one outcome of one decision attempt. `recorded`: the engine's answer
 * named the decision. `already-decided`: the request is no longer pending.
 * `not-recorded`: the request is still pending at the same revision, so a
 * retry may be offered. `stale`: the request or its subject changed since the
 * binding was read. `forbidden`: the engine refused the principal or the
 * tenant scope. `unknown`: the outcome could not be learned. `not-sent`:
 * nothing was sent.
 */
export type DecisionOutcome =
  | {
      kind: "recorded";
      requestUuid: RequestUuid;
      action: DecisionAction;
      decisionUuid: string;
      decidedBy: string | null;
      message: string;
    }
  | {
      kind: "already-decided";
      requestUuid: RequestUuid;
      status: string | null;
      resolvedDecisionUuid: string | null;
      decidedBy: string | null;
      message: string;
    }
  | { kind: "not-recorded"; requestUuid: RequestUuid; revision: ExpectedRevision; message: string }
  | { kind: "stale"; requestUuid: RequestUuid; message: string }
  | {
      kind: "forbidden";
      requestUuid: RequestUuid;
      reason: "principal" | "tenant-scope";
      message: string;
    }
  | { kind: "unknown"; requestUuid: RequestUuid; message: string }
  | { kind: "not-sent"; reason: "no-session" | "invalid-form"; message: string };

const OUTCOME_KINDS = {
  recorded: true,
  "already-decided": true,
  "not-recorded": true,
  stale: true,
  forbidden: true,
  unknown: true,
  "not-sent": true,
} as const satisfies Record<DecisionOutcome["kind"], true>;

export const DECISION_OUTCOME_KINDS: ReadonlyArray<DecisionOutcome["kind"]> = Object.keys(
  OUTCOME_KINDS,
) as ReadonlyArray<DecisionOutcome["kind"]>;

export function isDecisionOutcomeKind(value: string): value is DecisionOutcome["kind"] {
  return (DECISION_OUTCOME_KINDS as ReadonlyArray<string>).includes(value);
}
