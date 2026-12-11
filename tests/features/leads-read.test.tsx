import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { LeadDetailPanel, LeadInboxPanel } from "@/features/leads/inbox-panel";
import { LEAD_CONTACT_PII_NOTE, readLeadDetail, readLeadInbox } from "@/features/leads/read";

import {
  FICTIONAL_LEAD_HANDOFFS,
  FICTIONAL_NOT_READY_READINESS,
  FICTIONAL_READY_READINESS,
  FICTIONAL_SITE,
  FixtureEngineTransport,
  ThrowingEngineTransport,
} from "../fixtures/engine-transport.fixture";
import type { AuthorizedScope } from "@/types/gateway";

const scope: AuthorizedScope = {
  status: "authorized",
  partitionId: "part-a",
  tenantUuid: "tenant-a",
  siteUuid: FICTIONAL_SITE.siteUuid!,
  // Even a capability-laden scope must not unlock contact details: the
  // permission itself does not exist in the confirmed mapping yet.
  capabilities: ["lead-operator"],
};

const transport = () =>
  new FixtureEngineTransport({
    site: FICTIONAL_SITE,
    leads: FICTIONAL_LEAD_HANDOFFS,
    siteReadiness: { ...FICTIONAL_READY_READINESS },
    leadDetail: FICTIONAL_LEAD_HANDOFFS[0],
  });

describe("readLeadInbox (plan §5.2)", () => {
  it("lists site, source, submission time and receipt state per row", async () => {
    const result = await readLeadInbox({ scope, transport: transport() });
    expect(result.availability).toBeNull();
    expect(result.data?.returnedRows).toBe(2);
    const first = result.data?.rows[0];
    expect(first?.handoffUuid).toBe("lead-fictional-0001");
    expect(first?.siteUuid).toBe("site-fictional-0001");
    expect(first?.sourceConnectionUuid).toBe("connection-fictional-0001");
    expect(first?.submittedAt).toBe("2026-12-09T08:30:00Z");
    expect(first?.receipt.recoveryState).toBe("receipted");
    expect(first?.receipt.receiptRecorded).toBe(true);
    expect(first?.consent.consentPolicyVersion).toBe("consent-policy-fictional-3");
    const second = result.data?.rows[1];
    expect(second?.receipt.recoveryState).toBe("awaiting-reconciliation");
    expect(second?.receipt.receiptRecorded).toBe(false);
  });

  it("maps a NOT-READY readiness to blocked with the gate name visible", async () => {
    const result = await readLeadInbox({
      scope,
      transport: new FixtureEngineTransport({
        leads: FICTIONAL_LEAD_HANDOFFS,
        siteReadiness: FICTIONAL_NOT_READY_READINESS,
      }),
    });
    expect(result.availability?.code).toBe("blocked");
    expect(result.availability?.detail).toContain("restricted inbox certification");
    expect(result.data?.openGateNames).toContain(
      "durable local-only intake certification",
    );
  });

  it("maps empty only after a successful authorized read", async () => {
    const result = await readLeadInbox({
      scope,
      transport: new FixtureEngineTransport({
        leads: [],
        siteReadiness: FICTIONAL_READY_READINESS,
      }),
    });
    expect(result.availability?.code).toBe("empty");
  });

  it("maps a transport failure to not-available, never to empty or a count", async () => {
    const result = await readLeadInbox({ scope, transport: new ThrowingEngineTransport() });
    expect(result.availability?.code).toBe("not-available");
    expect(result.availability?.code).not.toBe("empty");
    expect(result.data).toBeNull();
  });

  it("maps FORBIDDEN to permission-denied, distinct from a failed read", async () => {
    const result = await readLeadInbox({
      scope,
      transport: new FixtureEngineTransport({
        leadsError: { code: "FORBIDDEN", message: "Fictional denial." },
      }),
    });
    expect(result.availability?.code).toBe("permission-denied");
  });
});

describe("readLeadDetail — Marketing PII permission gate", () => {
  it("always reports permission-denied for contact details", async () => {
    const result = await readLeadDetail({ scope, transport: transport(), handoffUuid: "lead-fictional-0001" });
    expect(result.availability?.code).toBe("permission-denied");
    expect(result.data?.contactPermission.granted).toBe(false);
    expect(result.data?.contactPermission.note).toBe(LEAD_CONTACT_PII_NOTE);
    expect(LEAD_CONTACT_PII_NOTE).toContain("does not exist");
    expect(LEAD_CONTACT_PII_NOTE).toContain("Marketing PII permission");
  });

  it("carries handoff metadata but no contact PII whatsoever", async () => {
    const result = await readLeadDetail({ scope, transport: transport(), handoffUuid: "lead-fictional-0001" });
    expect(result.data?.handoff?.handoffUuid).toBe("lead-fictional-0001");
    expect(result.data?.handoff?.sourceConnectionUuid).toBe("connection-fictional-0001");
    expect(result.data?.contactDetails).toBeNull();
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("given_name");
    expect(serialized).not.toContain("email");
  });
});

describe("lead panels render plan §5.2 surfaces", () => {
  it("renders inbox rows with site, source, submission time and receipt state", async () => {
    const result = await readLeadInbox({ scope, transport: transport() });
    const html = renderToString(<LeadInboxPanel view={result.data!} />);
    expect(html).toContain("site-fictional-0001");
    expect(html).toContain("connection-fictional-0001");
    expect(html).toContain("2026-12-09T08:30:00Z");
    expect(html).toContain("receipted");
    expect(html).toContain("awaiting-reconciliation");
    expect(html).toContain("2 leads returned by the");
  });

  it("renders the ready-gate case without a gate warning", async () => {
    const result = await readLeadInbox({ scope, transport: transport() });
    const html = renderToString(<LeadInboxPanel view={result.data!} />);
    expect(html).not.toContain("Intake gates still open");
  });

  it("renders the NOT-READY gates as blocked with names visible", async () => {
    const result = await readLeadInbox({
      scope,
      transport: new FixtureEngineTransport({
        leads: FICTIONAL_LEAD_HANDOFFS,
        siteReadiness: FICTIONAL_NOT_READY_READINESS,
      }),
    });
    const html = renderToString(<LeadInboxPanel view={result.data!} />);
    expect(html).toContain("Intake gates still open");
    expect(html).toContain("durable local-only intake certification");
    expect(html).toContain("restricted inbox certification");
  });

  it("renders the detail block without contact PII and with the permission line", async () => {
    const result = await readLeadDetail({
      scope,
      transport: transport(),
      handoffUuid: "lead-fictional-0001",
    });
    const html = renderToString(<LeadDetailPanel view={result.data!} />);
    expect(html).toContain("Not available.");
    expect(html).toContain("Marketing PII permission");
    expect(html).not.toContain("given_name");
    expect(html).not.toContain("email");
  });
});
