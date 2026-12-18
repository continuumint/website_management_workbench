import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FICTIONAL_DECISION_REQUESTS } from "./fixtures/engine-transport.fixture";
import { cookieJar } from "./stubs/next-server";
import {
  ACCESS_TOKEN,
  defaultIdentityAnswers,
  ENGINE_URL,
  IDENTITY_URL,
  OFFLINE,
  stubIdentityRoute,
} from "./stubs/identity-route";
import type { DecisionRequest } from "@/gql/documents";
import { recordContentDecision } from "@/server/content-decision";
import { selectTenant, signIn } from "@/server/session";
import { DECISION_FORM, parseDecisionCommand, pendingRowBinding } from "@/types/content-decision";

/**
 * One decision attempt against a fake engine route: every call the server
 * makes, the mutation and the read-back pages, is recorded and answered by
 * the script of each test. The identity route is the scripted fictional one
 * that signs the session in; nothing is live.
 */

const ROUTES = {
  WMS_IDENTITY_URL: IDENTITY_URL,
  WMS_ENGINE_URL: ENGINE_URL,
  WMS_SESSION_KEY: Buffer.alloc(32, 7).toString("base64"),
};

const [PENDING, DECIDED] = FICTIONAL_DECISION_REQUESTS as [DecisionRequest, DecisionRequest];
/** The acted request as the engine shows it once a decision landed. */
const DECIDED_REQUEST: DecisionRequest = {
  ...PENDING,
  status: "approved",
  revision: 2,
  resolvedDecisionUuid: "decision-fictional-0001",
  updatedBy: "approver-fictional",
};
const BINDING = {
  requestUuid: "request-fictional-0001",
  subjectHash: "sha256-fictional-subject-0001",
  expectedRevision: "1",
};
const READ_BACK_PAGE = { pageNumber: 1, limit: 50 };

type EngineCall = {
  /** The root field the document selects, the way the engine names its operations. */
  operation: string;
  query: string;
  url: string;
  headers: Record<string, string>;
  variables: Record<string, unknown>;
};

/** A fake engine route: each call is recorded and answered by `answer`, by the operation its document opens with. */
function engineRoute(answer: (call: EngineCall) => Response | typeof OFFLINE): {
  calls: EngineCall[];
  fetch: typeof fetch;
} {
  const calls: EngineCall[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    const body = JSON.parse(String(init?.body)) as { query: string; variables: Record<string, unknown> };
    const call: EngineCall = {
      operation: /\{\s*(\w+)/.exec(body.query)?.[1] ?? "",
      query: body.query,
      url: String(input),
      headers: { ...((init?.headers ?? {}) as Record<string, string>) },
      variables: body.variables,
    };
    calls.push(call);
    const reply = answer(call);
    if (reply === OFFLINE) throw new TypeError("fetch failed");
    return reply;
  };
  return { calls, fetch: fetcher };
}

function decisionForm(action = "approve", fields: Record<string, string> = BINDING): FormData {
  const form = new FormData();
  form.set(DECISION_FORM.action, action);
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return form;
}

const queuePage = (rows: DecisionRequest[], pageNumber = 1, total = rows.length): Response =>
  Response.json({
    data: {
      decisionRequestList: { pageSize: 50, pageNumber, total, decisionRequestList: rows },
    },
  });
const otherRows = (count: number, first = 0): DecisionRequest[] =>
  Array.from({ length: count }, (_, index) => ({
    ...PENDING,
    requestUuid: `request-other-${String(first + index)}`,
  }));
const decisionAnswer = (payload: unknown): Response =>
  Response.json({ data: { recordContentDecision: payload } });
const errorAnswer = (code: string): Response =>
  decisionAnswer({ decisionRequest: null, decision: null, error: { code, message: `Fictional ${code}.` } });
const recordedAnswer = (action: string): Response =>
  decisionAnswer({
    decisionRequest: {
      requestUuid: "request-fictional-0001",
      status: "decided",
      revision: 2,
      resolvedDecisionUuid: "decision-fictional-0009",
      updatedBy: "account-1",
    },
    decision: {
      decisionUuid: "decision-fictional-0009",
      action,
      subjectHash: "sha256-fictional-subject-0001",
      decidedBy: "account-1",
    },
    error: null,
  });

/** A script that answers the mutation with `first` and every read-back page with `pages`. */
function scripted(
  first: Response | typeof OFFLINE,
  pages: (call: EngineCall) => Response | typeof OFFLINE = () => queuePage([PENDING]),
): { calls: EngineCall[]; fetch: typeof fetch } {
  return engineRoute((call) =>
    call.operation === "recordContentDecision" ? first : pages(call),
  );
}

async function signedIn(): Promise<void> {
  for (const [name, value] of Object.entries(ROUTES)) vi.stubEnv(name, value);
  stubIdentityRoute(defaultIdentityAnswers());
  await signIn("ada@example.test", "Fictional-Pass-1");
  await selectTenant("tenant-b");
}

beforeEach(() => {
  cookieJar.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("the decision sent to the engine", () => {
  it.each(["approve", "reject"])(
    "sends the binding exactly as pinned under the session's principal and reports the recorded %s",
    async (action) => {
      await signedIn();
      const route = scripted(recordedAnswer(action));
      const outcome = await recordContentDecision(decisionForm(action), route.fetch);
      expect(outcome).toEqual({
        kind: "recorded",
        requestUuid: "request-fictional-0001",
        action,
        decisionUuid: "decision-fictional-0009",
        decidedBy: "account-1",
        message: expect.stringContaining("decision-fictional-0009"),
      });
      expect(route.calls).toHaveLength(1);
      const sent = route.calls[0];
      expect(sent?.url).toBe(ENGINE_URL);
      expect(sent?.headers["Part-Id"]).toBe("tenant-b");
      expect(sent?.headers.Authorization).toBe(`Bearer ${ACCESS_TOKEN}`);
      expect(sent?.query ?? "").toContain("mutation RecordContentDecision(");
      expect(sent?.variables).toEqual({
        action,
        expectedRevision: 1,
        requestUuid: "request-fictional-0001",
        subjectHash: "sha256-fictional-subject-0001",
      });
      expect(sent?.variables).not.toHaveProperty("approvedBy");
    },
  );

  it("sends nothing without a signed-in session", async () => {
    for (const [name, value] of Object.entries(ROUTES)) vi.stubEnv(name, value);
    const route = engineRoute(() => recordedAnswer("approve"));
    expect(await recordContentDecision(decisionForm(), route.fetch)).toEqual({
      kind: "not-sent",
      reason: "no-session",
      message: expect.stringContaining("no decision was sent"),
    });
    expect(route.calls).toHaveLength(0);
  });

  it("sends nothing for a form that is not a complete decision", async () => {
    await signedIn();
    const route = engineRoute(() => recordedAnswer("approve"));
    const incomplete = decisionForm("approve", { requestUuid: "request-fictional-0001" });
    expect(await recordContentDecision(incomplete, route.fetch)).toEqual({
      kind: "not-sent",
      reason: "invalid-form",
      message: expect.stringContaining("nothing was sent"),
    });
    expect(route.calls).toHaveLength(0);
  });

  it.each([
    ["FORBIDDEN", "principal"],
    ["TENANT_SCOPE_INVALID", "tenant-scope"],
  ] as const)("reports %s as forbidden (%s) without a read-back", async (code, reason) => {
    await signedIn();
    const route = scripted(errorAnswer(code));
    const outcome = await recordContentDecision(decisionForm(), route.fetch);
    expect(outcome).toMatchObject({ kind: "forbidden", requestUuid: "request-fictional-0001", reason });
    expect(outcome.kind === "forbidden" && outcome.message).toContain(code);
    expect(route.calls).toHaveLength(1);
  });

  it("reports STALE_SUBJECT as stale without a read-back", async () => {
    await signedIn();
    const route = scripted(errorAnswer("STALE_SUBJECT"));
    const outcome = await recordContentDecision(decisionForm(), route.fetch);
    expect(outcome).toMatchObject({ kind: "stale", requestUuid: "request-fictional-0001" });
    expect(outcome.kind === "stale" && outcome.message).toContain("STALE_SUBJECT");
    expect(route.calls).toHaveLength(1);
  });
});

describe("the read-back that settles an unconfirmed answer", () => {
  it("reports the request as already decided when CONFLICT is followed by a decided row", async () => {
    await signedIn();
    const route = scripted(errorAnswer("CONFLICT"), () => queuePage([DECIDED_REQUEST]));
    const outcome = await recordContentDecision(decisionForm(), route.fetch);
    expect(outcome).toMatchObject({
      kind: "already-decided",
      requestUuid: "request-fictional-0001",
      status: "approved",
      resolvedDecisionUuid: "decision-fictional-0001",
      decidedBy: "approver-fictional",
    });
    expect(outcome.kind === "already-decided" && outcome.message).toContain("CONFLICT");
    expect(route.calls).toHaveLength(2);
    expect(route.calls[1]?.operation).toBe("decisionRequestList");
    expect(route.calls[1]?.variables).toEqual(READ_BACK_PAGE);
    expect(route.calls[1]?.headers["Part-Id"]).toBe("tenant-b");
  });

  it("reports the attempt as not recorded when the row is still pending at the same revision", async () => {
    await signedIn();
    const route = scripted(errorAnswer("CONFLICT"));
    const outcome = await recordContentDecision(decisionForm(), route.fetch);
    expect(outcome).toMatchObject({
      kind: "not-recorded",
      requestUuid: "request-fictional-0001",
      revision: 1,
    });
    expect(outcome.kind === "not-recorded" && outcome.message).toContain("still pending at revision 1");
    expect(route.calls).toHaveLength(2);
  });

  it("reports the attempt as stale when the row is pending at another revision", async () => {
    await signedIn();
    const route = scripted(errorAnswer("CONFLICT"), () =>
      queuePage([{ ...PENDING, revision: 3 }]),
    );
    const outcome = await recordContentDecision(decisionForm(), route.fetch);
    expect(outcome).toMatchObject({ kind: "stale", requestUuid: "request-fictional-0001" });
    expect(outcome.kind === "stale" && outcome.message).toContain("now revision 3");
  });

  it("reads bounded pages until the request appears", async () => {
    await signedIn();
    const route = scripted(errorAnswer("CONFLICT"), (call) => {
      const pageNumber = Number(call.variables.pageNumber);
      return pageNumber === 1
        ? queuePage(otherRows(50), 1, 51)
        : queuePage([PENDING], pageNumber, 51);
    });
    const outcome = await recordContentDecision(decisionForm(), route.fetch);
    expect(outcome).toMatchObject({ kind: "not-recorded", revision: 1 });
    expect(route.calls.map((call) => call.variables.pageNumber)).toEqual([undefined, 1, 2]);
  });

  it("reports the outcome as unknown when bounded pages end without the request", async () => {
    await signedIn();
    const total = 10 * 50 + 1;
    const route = scripted(errorAnswer("CONFLICT"), (call) =>
      queuePage(otherRows(50, 50 * Number(call.variables.pageNumber)), Number(call.variables.pageNumber), total),
    );
    const outcome = await recordContentDecision(decisionForm(), route.fetch);
    expect(outcome).toMatchObject({ kind: "unknown", requestUuid: "request-fictional-0001" });
    expect(outcome.kind === "unknown" && outcome.message).toContain("not found among the first 500");
    expect(route.calls).toHaveLength(1 + 10);
  });

  it("reports the outcome as unknown when a page after the first ends the queue without the request", async () => {
    await signedIn();
    const route = scripted(errorAnswer("CONFLICT"), (call) =>
      Number(call.variables.pageNumber) === 1 ? queuePage(otherRows(50), 1, 60) : queuePage(otherRows(10, 50), 2, 60),
    );
    const outcome = await recordContentDecision(decisionForm(), route.fetch);
    expect(outcome).toMatchObject({ kind: "unknown" });
    expect(route.calls).toHaveLength(3);
  });

  it("reports the outcome as unknown when the read-back fails", async () => {
    await signedIn();
    const route = scripted(errorAnswer("CONFLICT"), () => OFFLINE);
    const outcome = await recordContentDecision(decisionForm(), route.fetch);
    expect(outcome).toMatchObject({ kind: "unknown", requestUuid: "request-fictional-0001" });
    expect(outcome.kind === "unknown" && outcome.message).toContain("could not be read back");
    expect(route.calls).toHaveLength(2);
  });

  it("reports the outcome as unknown when the read-back answers a payload error", async () => {
    await signedIn();
    const route = scripted(errorAnswer("CONFLICT"), () =>
      Response.json({ data: { decisionRequestList: { error: { code: "FORBIDDEN", message: "No." } } } }),
    );
    const outcome = await recordContentDecision(decisionForm(), route.fetch);
    expect(outcome).toMatchObject({ kind: "unknown" });
    expect(outcome.kind === "unknown" && outcome.message).toContain("FORBIDDEN");
  });

  it.each([
    ["a lost answer", OFFLINE, "did not answer"],
    ["a refused route", new Response("down", { status: 503 }), "HTTP 503"],
    [
      "a top-level GraphQL error",
      Response.json({ errors: [{ message: "Fictional resolver fault." }] }),
      "GraphQL error: Fictional resolver fault.",
    ],
    ["a body that is not JSON", new Response("<html>down</html>", { status: 200 }), "not JSON"],
    ["an answer without the decision field", Response.json({ data: {} }), "no recordContentDecision data"],
    ["a null decision payload", decisionAnswer(null), "no decision payload"],
    [
      "a decision payload without a decision",
      decisionAnswer({ decisionRequest: { status: "decided" }, decision: null, error: null }),
      "named no decision",
    ],
  ] as const)("reads the request back after %s", async (_name, answer, reason) => {
    await signedIn();
    const route = scripted(answer);
    const outcome = await recordContentDecision(decisionForm(), route.fetch);
    expect(outcome).toMatchObject({ kind: "not-recorded", revision: 1 });
    expect(outcome.kind === "not-recorded" && outcome.message).toContain(reason);
    expect(route.calls).toHaveLength(2);
  });
});

describe("the decision binding", () => {
  it("comes from an engine row only while the row is pending and complete", () => {
    expect(pendingRowBinding(PENDING)).toEqual({
      requestUuid: "request-fictional-0001",
      subjectHash: "sha256-fictional-subject-0001",
      expectedRevision: 1,
    });
    expect(pendingRowBinding(DECIDED)).toBeNull();
    expect(pendingRowBinding({ ...PENDING, revision: null })).toBeNull();
    expect(pendingRowBinding({ ...PENDING, subjectHash: null })).toBeNull();
    expect(pendingRowBinding({ ...PENDING, status: "decided" })).toBeNull();
  });

  it("comes from form data only as a complete decision", () => {
    expect(parseDecisionCommand(decisionForm("reject"))).toEqual({
      action: "reject",
      binding: {
        requestUuid: "request-fictional-0001",
        subjectHash: "sha256-fictional-subject-0001",
        expectedRevision: 1,
      },
    });
    for (const incomplete of [
      decisionForm("decide"),
      decisionForm("approve", { ...BINDING, expectedRevision: "1.5" }),
      decisionForm("approve", { ...BINDING, expectedRevision: "-1" }),
      decisionForm("approve", { ...BINDING, expectedRevision: "99999999999999999999" }),
      decisionForm("approve", { ...BINDING, subjectHash: "" }),
      decisionForm("approve", { ...BINDING, requestUuid: "" }),
    ]) {
      expect(parseDecisionCommand(incomplete)).toBeNull();
    }
    const withFile = decisionForm();
    withFile.set(DECISION_FORM.subjectHash, new Blob(["hash"]), "hash");
    expect(parseDecisionCommand(withFile)).toBeNull();
  });
});
