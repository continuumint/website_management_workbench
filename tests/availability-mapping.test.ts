import { describe, expect, it } from "vitest";

import {
  AVAILABILITY_SCREENS,
  SCREEN_AVAILABILITY_RULES,
  TRIGGER_STATE,
  engineErrorTrigger,
  screenAvailability,
  screenStateCoverage,
  type AvailabilityTrigger,
  type AvailabilityTriggerKind,
  type MappedTriggerKind,
} from "@/lib/availability-mapping";
import { AVAILABILITY_CODES } from "@/types/availability";

const gate = { gate: "intake-certified", owner: "Marketing Engine" };

/** One representative outcome per trigger kind, for table coverage checks. */
const SAMPLE_TRIGGERS: Record<AvailabilityTriggerKind, AvailabilityTrigger> = {
  "read-in-flight": { kind: "read-in-flight" },
  "transport-unavailable": { kind: "transport-unavailable", reason: "gateway down" },
  "engine-denied": { kind: "engine-denied", code: "FORBIDDEN" },
  "engine-conflict": { kind: "engine-conflict", code: "CONFLICT" },
  "engine-reconciliation": { kind: "engine-reconciliation", code: "PENDING_RECONCILIATION" },
  "engine-failed": { kind: "engine-failed", code: "MYSTERY", reason: "unclassified" },
  "stale-read": { kind: "stale-read", reason: "newer rows exist" },
  "authorized-read-empty": { kind: "authorized-read-empty" },
  "authorized-read-content": { kind: "authorized-read-content" },
  "gates-open": { kind: "gates-open", gates: [gate] },
  "marketing-connection-missing": { kind: "marketing-connection-missing" },
  "reconciliation-outstanding": { kind: "reconciliation-outstanding", reason: "receipt unconfirmed" },
  "gateway-confirmation-pending": { kind: "gateway-confirmation-pending" },
};

describe("trigger to state codes", () => {
  it("produces empty only from a successful authorized read", () => {
    const empties = Object.entries(TRIGGER_STATE).filter(([, code]) => code === "empty");
    expect(empties).toEqual([["authorized-read-empty", "empty"]]);
  });

  it("keeps permission-denied, failed and not-available distinct", () => {
    expect(TRIGGER_STATE["engine-denied"]).toBe("permission-denied");
    expect(TRIGGER_STATE["engine-failed"]).toBe("failed");
    expect(TRIGGER_STATE["transport-unavailable"]).toBe("not-available");
    expect(TRIGGER_STATE["marketing-connection-missing"]).toBe("not-connected");
  });

  it("maps every kind to a nine-state code", () => {
    for (const code of new Set(Object.values(TRIGGER_STATE))) {
      expect(AVAILABILITY_CODES).toContain(code);
    }
  });
});

describe("engineErrorTrigger", () => {
  it("maps permission-shaped codes to engine-denied", () => {
    for (const code of ["FORBIDDEN", "STALE_SUBJECT", "TENANT_SCOPE_INVALID"] as const) {
      expect(engineErrorTrigger(code)).toEqual({ kind: "engine-denied", code });
    }
  });

  it("maps conflict codes to stale and reconciliation to its own state", () => {
    expect(engineErrorTrigger("CONFLICT")).toEqual({ kind: "engine-conflict", code: "CONFLICT" });
    expect(engineErrorTrigger("INVALID_TRANSITION")).toEqual({
      kind: "engine-conflict",
      code: "INVALID_TRANSITION",
    });
    expect(engineErrorTrigger("PENDING_RECONCILIATION")).toEqual({
      kind: "engine-reconciliation",
      code: "PENDING_RECONCILIATION",
    });
  });

  it("degrades unconfirmed codes to failed instead of inventing a state", () => {
    expect(engineErrorTrigger("SOMETHING_NEW")).toEqual({
      kind: "engine-failed",
      code: "SOMETHING_NEW",
      reason: "The engine returned an unclassified error.",
    });
  });
});

describe("per-screen mapping rules", () => {
  it("resolves every table entry to its trigger-state code", () => {
    for (const screen of AVAILABILITY_SCREENS) {
      for (const [kind, detail] of Object.entries(SCREEN_AVAILABILITY_RULES[screen])) {
        const trigger = SAMPLE_TRIGGERS[kind as AvailabilityTriggerKind];
        const resolved = screenAvailability(screen, trigger);
        expect(resolved, `${screen} / ${kind} (${detail})`).not.toBeNull();
        expect(resolved?.code).toBe(TRIGGER_STATE[kind as MappedTriggerKind]);
      }
    }
  });

  it("maps a missing Marketing mapping to not-connected on the reading screens", () => {
    for (const screen of ["sites-assistant", "leads", "connections"] as const) {
      const resolved = screenAvailability(screen, SAMPLE_TRIGGERS["marketing-connection-missing"]);
      expect(resolved?.code).toBe("not-connected");
    }
    for (const screen of ["sign-in-scope", "overview"] as const) {
      expect(
        screenAvailability(screen, SAMPLE_TRIGGERS["marketing-connection-missing"]),
      ).toBeNull();
    }
  });

  it("produces empty on a screen only through the authorized empty read", () => {
    for (const screen of AVAILABILITY_SCREENS) {
      const resolved = screenAvailability(screen, SAMPLE_TRIGGERS["authorized-read-empty"]);
      if (resolved) expect(resolved.code).toBe("empty");
      for (const [kind, trigger] of Object.entries(SAMPLE_TRIGGERS)) {
        if (kind === "authorized-read-empty" || kind === "authorized-read-content") continue;
        const outcome = screenAvailability(screen, trigger);
        if (outcome) expect(outcome.code, `${screen} / ${kind}`).not.toBe("empty");
      }
    }
  });

  it("renders the gate and its owner in the blocked detail", () => {
    const resolved = screenAvailability("sites-assistant", SAMPLE_TRIGGERS["gates-open"]);
    expect(resolved?.code).toBe("blocked");
    expect(resolved?.detail).toContain("intake-certified");
    expect(resolved?.detail).toContain("Marketing Engine");
  });

  it("carries the engine code in the permission-denied detail", () => {
    const resolved = screenAvailability("connections", SAMPLE_TRIGGERS["engine-denied"]);
    expect(resolved?.code).toBe("permission-denied");
    expect(resolved?.detail).toContain("FORBIDDEN");
  });

  it("maps the pending gateway confirmation to a blocked state that names the gate", () => {
    const resolved = screenAvailability(
      "sign-in-scope",
      SAMPLE_TRIGGERS["gateway-confirmation-pending"],
    );
    expect(resolved?.code).toBe("blocked");
    expect(resolved?.detail).toContain("Phase-0 gateway confirmation");
  });

  it("refuses a stale sign-in screen and shows stale only on data screens", () => {
    expect(screenAvailability("sign-in-scope", SAMPLE_TRIGGERS["stale-read"])).toBeNull();
    for (const screen of ["overview", "sites-assistant", "leads"] as const) {
      const resolved = screenAvailability(screen, SAMPLE_TRIGGERS["stale-read"]);
      expect(resolved?.code).toBe("stale");
    }
  });

  it("shows pending reconciliation for unresolved write outcomes", () => {
    for (const screen of ["sites-assistant", "leads"] as const) {
      const resolved = screenAvailability(
        screen,
        SAMPLE_TRIGGERS["reconciliation-outstanding"]
      );
      expect(resolved?.code).toBe("pending-reconciliation");
      expect(resolved?.detail).toContain("reconcil");
    }
  });

  it("shows loading only while an authorized read is in flight", () => {
    for (const screen of AVAILABILITY_SCREENS) {
      const resolved = screenAvailability(
        screen,
        SAMPLE_TRIGGERS["read-in-flight"]
      );
      if (resolved) expect(resolved.code).toBe("loading");
    }
    expect(screenAvailability("sign-in-scope", SAMPLE_TRIGGERS["read-in-flight"])).toBeNull();
  });

  it("returns null for successful content so the screen renders its data", () => {
    for (const screen of AVAILABILITY_SCREENS) {
      expect(
        screenAvailability(screen, SAMPLE_TRIGGERS["authorized-read-content"]),
      ).toBeNull();
    }
  });
});

describe("screen coverage", () => {
  it("stays inside the nine states", () => {
    for (const screen of AVAILABILITY_SCREENS) {
      for (const code of screenStateCoverage(screen)) {
        expect(AVAILABILITY_CODES).toContain(code);
      }
    }
  });

  it("covers each phase-0/1 screen with the states its reads need", () => {
    expect(screenStateCoverage("leads")).toEqual(
      expect.arrayContaining([
        "loading",
        "empty",
        "permission-denied",
        "failed",
        "not-connected",
        "pending-reconciliation",
      ]),
    );
    expect(screenStateCoverage("connections")).toEqual(
      expect.arrayContaining(["not-connected", "empty", "failed", "permission-denied"]),
    );
    expect(screenStateCoverage("sites-assistant")).toEqual(
      expect.arrayContaining(["blocked", "not-connected", "stale", "empty"]),
    );
    expect(screenStateCoverage("sign-in-scope")).toEqual(
      expect.arrayContaining(["blocked", "not-available", "permission-denied", "failed"]),
    );
    expect(screenStateCoverage("overview")).toEqual(
      expect.arrayContaining(["loading", "empty", "stale", "not-available", "blocked"]),
    );
  });
});
