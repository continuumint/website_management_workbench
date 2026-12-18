import "server-only";

import {
  type DecisionRequest,
  type DecisionRequestListQueryResult,
  recordContentDecisionMutation,
} from "@/gql/documents";
import { engineUrl } from "@/server/engine";
import { LiveEngineReadTransport } from "@/server/live-engine-transport";
import { signedInCall } from "@/server/session";
import type { TransportResult } from "@/types/engine-transport";
import {
  DECISION_PENDING,
  type DecisionCommand,
  type DecisionOutcome,
  type RequestUuid,
  parseDecisionCommand,
} from "@/types/content-decision";

const CALL_TIMEOUT_MS = 15_000;
const READ_BACK_PAGE_SIZE = 50;
const READ_BACK_MAX_PAGES = 10;

type JsonObject = Record<string, unknown>;
type Route = { url: string; accessToken: string; partId: string };

const NO_SESSION: DecisionOutcome = {
  kind: "not-sent",
  reason: "no-session",
  message:
    "No signed-in session with a chosen tenant reached this action, so no decision was sent.",
};
const INVALID_FORM: DecisionOutcome = {
  kind: "not-sent",
  reason: "invalid-form",
  message:
    "The form carried no complete decision (request, subject hash, revision and action), so nothing was sent.",
};

/**
 * Records one content decision for the signed-in person and returns its one
 * outcome. The binding travels exactly as the engine pinned it and
 * `approvedBy` is never sent: the gateway principal is the only decision
 * authority. An answer that does not say whether the decision was recorded
 * (CONFLICT, a GraphQL error, a malformed, refused or lost answer) settles
 * nothing by itself: the request is then read back through bounded queue
 * pages, and that read decides the outcome.
 */
export async function recordContentDecision(
  form: FormData,
  fetcher: typeof fetch = fetch,
): Promise<DecisionOutcome> {
  const call = await signedInCall();
  if (call === null || call.tenant === null) return NO_SESSION;
  const command = parseDecisionCommand(form);
  if (command === null) return INVALID_FORM;
  const route = { url: engineUrl(), accessToken: call.accessToken, partId: call.tenant };
  const answer = await sendDecision(route, command, fetcher);
  const settled = answer.kind === "payload" ? settle(answer.payload, command) : answer;
  if (settled.kind === "outcome") return settled.outcome;
  const readBack = await readRequestBack(
    new LiveEngineReadTransport(route, fetcher),
    command.binding.requestUuid,
  );
  return readBackOutcome(readBack, command, settled.reason);
}

/** An answer the engine route gave, or the reason it confirms nothing by itself. */
type DecisionAnswer =
  | { kind: "payload"; payload: JsonObject | null }
  | { kind: "unconfirmed"; reason: string };

type Settled = { kind: "outcome"; outcome: DecisionOutcome } | { kind: "unconfirmed"; reason: string };

async function sendDecision(
  route: Route,
  command: DecisionCommand,
  fetcher: typeof fetch,
): Promise<DecisionAnswer> {
  const { binding } = command;
  let response: Response;
  try {
    response = await fetcher(route.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "Part-Id": route.partId,
        Authorization: `Bearer ${route.accessToken}`,
      },
      body: JSON.stringify({
        query: recordContentDecisionMutation.document,
        variables: {
          action: command.action,
          expectedRevision: binding.expectedRevision,
          requestUuid: binding.requestUuid,
          subjectHash: binding.subjectHash,
        },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    });
  } catch {
    return { kind: "unconfirmed", reason: "the engine route did not answer" };
  }
  if (!response.ok) {
    return { kind: "unconfirmed", reason: `the engine route answered HTTP ${response.status}` };
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return {
      kind: "unconfirmed",
      reason: "the engine route answered with a body that is not JSON",
    };
  }
  const envelope = recordOf(body);
  if (envelope === null) {
    return {
      kind: "unconfirmed",
      reason: "the engine route answered with a body that is not a GraphQL answer",
    };
  }
  const errors = envelope.errors;
  if (Array.isArray(errors) && errors.length > 0) {
    const message = text(recordOf(errors[0])?.message);
    return {
      kind: "unconfirmed",
      reason:
        message === null
          ? "the engine returned a GraphQL error without a message"
          : `the engine returned a GraphQL error: ${message}`,
    };
  }
  const field = recordOf(envelope.data)?.recordContentDecision;
  if (field === undefined) {
    return {
      kind: "unconfirmed",
      reason: "the engine answer carries no recordContentDecision data",
    };
  }
  return { kind: "payload", payload: recordOf(field) };
}

function settle(payload: JsonObject | null, command: DecisionCommand): Settled {
  const { binding } = command;
  if (payload === null) {
    return { kind: "unconfirmed", reason: "the engine answer carried no decision payload" };
  }
  const error = recordOf(payload.error);
  if (error !== null) {
    const code = text(error.code) ?? "an unnamed error code";
    switch (code) {
      case "FORBIDDEN":
        return {
          kind: "outcome",
          outcome: {
            kind: "forbidden",
            requestUuid: binding.requestUuid,
            reason: "principal",
            message:
              "The engine refused the decision (FORBIDDEN): the signed-in person may not record content decisions, so nothing was recorded.",
          },
        };
      case "TENANT_SCOPE_INVALID":
        return {
          kind: "outcome",
          outcome: {
            kind: "forbidden",
            requestUuid: binding.requestUuid,
            reason: "tenant-scope",
            message:
              "The engine refused the decision (TENANT_SCOPE_INVALID): the request is not in this tenant, so nothing was recorded.",
          },
        };
      case "STALE_SUBJECT":
        return {
          kind: "outcome",
          outcome: {
            kind: "stale",
            requestUuid: binding.requestUuid,
            message:
              "The engine refused the decision (STALE_SUBJECT): the request or its subject changed since it was read. Review the row and decide from its current version.",
          },
        };
      default:
        // CONFLICT is read back like every other unconfirmed answer: the
        // request's own row, not the error, settles what the attempt did.
        return { kind: "unconfirmed", reason: `the engine answered ${code}` };
    }
  }
  const decision = recordOf(payload.decision);
  const decisionUuid = text(decision?.decisionUuid);
  if (decision === null || decisionUuid === null || text(decision.action) !== command.action) {
    return { kind: "unconfirmed", reason: "the engine answer named no decision" };
  }
  const decidedBy = text(decision.decidedBy);
  return {
    kind: "outcome",
    outcome: {
      kind: "recorded",
      requestUuid: binding.requestUuid,
      action: command.action,
      decisionUuid,
      decidedBy,
      message: `The request is ${command.action === "approve" ? "approved" : "rejected"}: decision ${decisionUuid}${
        decidedBy === null ? "" : `, decided under ${decidedBy}`
      }.`,
    },
  };
}

type ReadBack =
  | { kind: "row"; row: DecisionRequest }
  | { kind: "missing" }
  | { kind: "failed"; reason: string };

async function readRequestBack(
  transport: LiveEngineReadTransport,
  requestUuid: RequestUuid,
): Promise<ReadBack> {
  for (let pageNumber = 1; pageNumber <= READ_BACK_MAX_PAGES; pageNumber += 1) {
    let result: TransportResult<DecisionRequestListQueryResult>;
    try {
      result = await transport.readDecisionRequestList({ pageNumber, limit: READ_BACK_PAGE_SIZE });
    } catch (error) {
      return {
        kind: "failed",
        reason:
          error instanceof Error && error.message !== ""
            ? error.message
            : "The engine route raised an unknown failure.",
      };
    }
    if (result.error !== null) {
      return {
        kind: "failed",
        reason:
          result.error.code === "graphql"
            ? `a GraphQL error: ${result.error.message}`
            : `${result.error.code}: ${result.error.message}`,
      };
    }
    const list = result.payload?.decisionRequestList ?? null;
    if (list === null) return { kind: "missing" };
    const rows = list.decisionRequestList ?? [];
    const row = rows.find((entry) => entry.requestUuid === requestUuid);
    if (row !== undefined) return { kind: "row", row };
    const total = list.total;
    if (
      rows.length < READ_BACK_PAGE_SIZE ||
      (total !== null && pageNumber * READ_BACK_PAGE_SIZE >= total)
    ) {
      return { kind: "missing" };
    }
  }
  return { kind: "missing" };
}

function readBackOutcome(
  readBack: ReadBack,
  command: DecisionCommand,
  reason: string,
): DecisionOutcome {
  const { binding } = command;
  const requestUuid = binding.requestUuid;
  if (readBack.kind === "failed") {
    return {
      kind: "unknown",
      requestUuid,
      message: `The engine's answer did not confirm the decision (${reason}), and the request could not be read back (${readBack.reason}), so the outcome is unknown. Check the queue before deciding again.`,
    };
  }
  if (readBack.kind === "missing") {
    return {
      kind: "unknown",
      requestUuid,
      message: `The engine's answer did not confirm the decision (${reason}), and the request was not found among the first ${
        READ_BACK_MAX_PAGES * READ_BACK_PAGE_SIZE
      } queue entries, so the outcome is unknown. Check the queue before deciding again.`,
    };
  }
  const { row } = readBack;
  if (row.status !== DECISION_PENDING) {
    const decision =
      row.resolvedDecisionUuid === null ? "" : ` (decision ${row.resolvedDecisionUuid})`;
    const by = row.updatedBy === null ? "" : `, decided by ${row.updatedBy}`;
    return {
      kind: "already-decided",
      requestUuid,
      status: row.status,
      resolvedDecisionUuid: row.resolvedDecisionUuid,
      decidedBy: row.updatedBy,
      message: `The engine's answer did not confirm the decision (${reason}). The engine shows this request as no longer pending (status ${
        row.status ?? "not recorded"
      })${decision}${by}; this attempt is not reported as the one that recorded it.`,
    };
  }
  if (row.revision === binding.expectedRevision && row.subjectHash === binding.subjectHash) {
    return {
      kind: "not-recorded",
      requestUuid,
      revision: binding.expectedRevision,
      message: `The engine's answer did not confirm the decision (${reason}). The request is still pending at revision ${binding.expectedRevision}, so the decision can be attempted again.`,
    };
  }
  return {
    kind: "stale",
    requestUuid,
    message: `The engine's answer did not confirm the decision (${reason}), and the request changed since it was read (now revision ${
      row.revision ?? "unknown"
    }). Review the row and decide from its current version.`,
  };
}

function recordOf(value: unknown): JsonObject | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}
