import { describe, expect, it } from "vitest";

import {
  AdvertisingDraftState,
  DecisionOutcome,
  loadAdvertisingDraft,
} from "@/server/advertising-draft";

describe("ads loadAdvertisingDraft (T2-06 / UI-01)", () => {
  it("loads the full nested draft with revision, account, tenant, currency, period, operation, and maximum spend", () => {
    const draft = loadAdvertisingDraft("rev-current");
    expect(draft.revision).toBe("rev-current");
    expect(draft.tenant).toBe("tenant-a");
    expect(draft.account).toBe("account-1");
    expect(draft.operation).toBe("increase_budget");
    expect(draft.currency).toBe("USD");
    expect(draft.maximumSpend).toBe(500);
    expect(draft.period.start).toBe("2026-01-01");
    expect(draft.period.end).toBe("2026-12-31");
  });

  it("includes campaign children, creative, audience, and bid fields", () => {
    const draft = loadAdvertisingDraft("rev-current");
    const keys = draft.fields.map((field) => field.key);
    expect(keys).toContain("campaign_id");
    expect(keys).toContain("creative");
    expect(keys).toContain("audience");
    expect(keys).toContain("bid_max_cpc");
  });
});

describe("ads state shape (T2-06 / UI-01)", () => {
  it("AdvertisingDraftState carries status discriminator for distinct availability states", () => {
    const states: AdvertisingDraftState[] = [
      { status: "denied" },
      { status: "unavailable" },
      { status: "stale", reason: "test", revision: "rev-stale" },
      { status: "ready", draft: loadAdvertisingDraft("rev-current") },
    ];
    expect(states[0].status).toBe("denied");
    expect(states[1].status).toBe("unavailable");
    expect(states[2].status).toBe("stale");
    expect(states[3].status).toBe("ready");
  });
});

describe("ads decision outcome shape (T2-06 / UI-02, P2-01)", () => {
  it("DecisionOutcome carries kind discriminator for approved and rejected", () => {
    const outcomes: DecisionOutcome[] = [
      { kind: "approved", actor: "alice", revision: "rev-current" },
      { kind: "rejected", reason: "stale" },
      { kind: "rejected", reason: "account" },
      { kind: "rejected", reason: "actor" },
    ];
    expect(outcomes[0].kind).toBe("approved");
    expect(outcomes[1].kind).toBe("rejected");
    expect(outcomes[2].kind).toBe("rejected");
    expect(outcomes[3].kind).toBe("rejected");
  });
});
