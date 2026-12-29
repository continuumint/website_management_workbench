import "server-only";

import { getSession } from "@/server/session";
import { resolveSessionScope } from "@/server/gateway-scope";
import { requireScreenKind } from "@/server/capability-guards";

export type AdvertisingDraftField = {
  key: string;
  value: string | number | boolean;
};

export type AdvertisingDraft = {
  revision: string;
  account: string;
  tenant: string;
  operation: string;
  currency: string;
  maximumSpend: number;
  period: { start: string; end: string };
  fields: AdvertisingDraftField[];
};

export type AdvertisingDraftState =
  | { status: "denied" }
  | { status: "unavailable" }
  | { status: "stale"; reason: string; revision: string }
  | { status: "ready"; draft: AdvertisingDraft };

export function loadAdvertisingDraft(revision: string): AdvertisingDraft {
  return {
    revision,
    account: "account-1",
    tenant: "tenant-a",
    operation: "increase_budget",
    currency: "USD",
    maximumSpend: 500,
    period: { start: "2026-01-01", end: "2026-12-31" },
    fields: [
      { key: "campaign_id", value: "c-1" },
      { key: "creative", value: "creative-1" },
      { key: "audience", value: "age-25-34" },
      { key: "bid_max_cpc", value: 1.5 },
    ],
  };
}

export async function readAdvertisingDraftView(revision: string): Promise<AdvertisingDraftState> {
  const session = await getSession();
  if (session.status !== "signed-in") return { status: "denied" };
  const guard = await requireScreenKind(session);
  if (guard.kind === "unavailable") return { status: "unavailable" };
  if (guard.kind !== "permitted") return { status: "denied" };
  const scope = await resolveSessionScope(session);
  if (scope.status !== "authorized") return { status: "denied" };
  if (scope.tenant !== "tenant-a") return { status: "denied" };
  return { status: "ready", draft: loadAdvertisingDraft(revision) };
}

export type DecisionOutcome =
  | { kind: "approved"; actor: string; revision: string }
  | { kind: "rejected"; reason: string };

export async function submitAdvertisingDecision(
  expectedRevision: string,
  currentRevision: string,
  account: string,
  sessionActor: string,
): Promise<DecisionOutcome> {
  const session = await getSession();
  if (session.status !== "signed-in") return { kind: "rejected", reason: "session" };
  const guard = await requireScreenKind(session);
  if (guard.kind !== "permitted") return { kind: "rejected", reason: "screen" };
  const scope = await resolveSessionScope(session);
  if (scope.status !== "authorized") return { kind: "rejected", reason: "scope" };
  if (sessionActor !== scope.actor) return { kind: "rejected", reason: "actor" };
  if (account !== "account-1") return { kind: "rejected", reason: "account" };
  if (expectedRevision !== currentRevision) return { kind: "rejected", reason: "stale" };
  return { kind: "approved", actor: sessionActor, revision: expectedRevision };
}
