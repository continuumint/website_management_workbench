import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";

import { AvailabilityState } from "@/components/kit/availability-state";
import { LeadHandoffDetailPanel } from "@/features/leads/inbox-panel";
import { E_PII_01_REDACTION, readLeadHandoffDetail } from "@/features/leads/read";
import type { LeadHandoff, LeadHandoffQueryResult } from "@/gql/documents";
import {
  EngineTransportPendingError,
  type EngineReadTransport,
  type TransportResult,
} from "@/types/engine-transport";
import type { AuthorizedScope } from "@/types/gateway";
import {
  FICTIONAL_LEAD_HANDOFFS,
  FICTIONAL_SITE,
  FixtureEngineTransport,
  ThrowingEngineTransport,
} from "../fixtures/engine-transport.fixture";

/**
 * W-01 live receipt read through the existing transport port. A pending
 * transport yields the existing pending state; content renders the recorded
 * receipt fields verbatim; contact PII in a payload is redacted (E-PII-01).
 * Every payload is fictional and labeled.
 */

const scope: AuthorizedScope = {
  status: "authorized",
  partitionId: "part-a",
  tenantUuid: "tenant-a",
  siteUuid: FICTIONAL_SITE.siteUuid!,
  capabilities: ["lead-operator"],
};

const receipted = FICTIONAL_LEAD_HANDOFFS[0]!;

class PendingLeadTransport extends ThrowingEngineTransport {
  async readLeadHandoff(): Promise<never> {
    throw new EngineTransportPendingError();
  }
}

/** The engine answered the detail read with a payload-level denial. */
class DeniedLeadTransport extends FixtureEngineTransport {
  async readLeadHandoff(): Promise<TransportResult<LeadHandoffQueryResult>> {
    return { payload: null, error: { code: "FORBIDDEN", message: "Fictional denial." } };
  }
}

describe("readLeadHandoffDetail (W-01 live receipt)", () => {
  it("yields the existing pending state for a transport that is still pending", async () => {
    const transport: EngineReadTransport = new PendingLeadTransport();
    const result = await readLeadHandoffDetail(transport, scope, "lead-fictional-0001");
    expect(result.availability?.code).toBe("blocked");
    expect(result.availability?.detail).toContain("kickoff §4.5 items 3 and 5");
    expect(result.data).toBeNull();
    const html = renderToString(<AvailabilityState {...result.availability!} />);
    expect(html).toContain(`data-availability-code="blocked"`);
  });

  it("renders the recorded receipt fields verbatim", async () => {
    const transport = new FixtureEngineTransport({ leadDetail: receipted });
    const result = await readLeadHandoffDetail(transport, scope, "lead-fictional-0001");
    expect(result.availability).toBeNull();
    expect(result.data?.receipt).toEqual({
      handoffUuid: "lead-fictional-0001",
      siteUuid: "site-fictional-0001",
      sourceConnectionUuid: "connection-fictional-0001",
      submissionKey: "submission-key-fictional-0001",
      confirmedPayloadHmac: "hmac-value-fictional",
      consentPolicyVersion: "consent-policy-fictional-3",
      remoteReceiptReference: "receipt-fictional-0001",
      recoveryState: "receipted",
      revision: 2,
      submittedAt: "2026-12-09T08:30:00Z",
      updatedAt: "2026-12-09T08:31:00Z",
    });
    expect(result.data?.redactedFields).toEqual([]);

    const html = renderToString(<LeadHandoffDetailPanel view={result.data!} />);
    expect(html).toContain("receipt-fictional-0001");
    expect(html).toContain("submission-key-fictional-0001");
    expect(html).toContain("hmac-value-fictional");
    expect(html).toContain("consent-policy-fictional-3");
    expect(html).toContain("receipted");
    expect(html).toContain("2026-12-09T08:30:00Z");
    expect(html).not.toContain("not recorded");
    expect(html).not.toContain(E_PII_01_REDACTION);
    expect(html).toContain("Contact details: not available.");
  });

  it("renders an unrecorded field as not recorded, never as an invented value", async () => {
    const transport = new FixtureEngineTransport({ leadDetail: FICTIONAL_LEAD_HANDOFFS[1]! });
    const result = await readLeadHandoffDetail(transport, scope, "lead-fictional-0002");
    expect(result.data?.receipt.remoteReceiptReference).toBeNull();
    const html = renderToString(<LeadHandoffDetailPanel view={result.data!} />);
    expect(html).toContain("Remote receipt reference</dt><dd");
    expect(html).toContain("not recorded");
  });

  it("redacts contact PII in the payload, by field name and by value", async () => {
    const piiPayload = {
      ...receipted,
      remoteReceiptReference: "lead@example.com",
      email: "lead@example.com",
      phone: "+15551234567",
      text: "Call me about the fictional product.",
      contact: { note: "visitor@example.invalid" },
    } as unknown as LeadHandoff;
    const transport = new FixtureEngineTransport({ leadDetail: piiPayload });
    const result = await readLeadHandoffDetail(transport, scope, "lead-fictional-0001");

    expect(result.data?.receipt.remoteReceiptReference).toBe(E_PII_01_REDACTION);
    expect(result.data?.receipt.submissionKey).toBe("submission-key-fictional-0001");
    expect(result.data?.redactedFields).toEqual(
      expect.arrayContaining(["remoteReceiptReference", "email", "phone", "text", "contact.note"]),
    );

    const serialized = JSON.stringify(result);
    expect(serialized).toContain(E_PII_01_REDACTION);
    expect(serialized).not.toContain("lead@example.com");
    expect(serialized).not.toContain("+15551234567");
    expect(serialized).not.toContain("Call me about");
    expect(serialized).not.toContain("visitor@example.invalid");

    const html = renderToString(<LeadHandoffDetailPanel view={result.data!} />);
    expect(html).toContain("contact.note [redacted: E-PII-01]");
    expect(html).not.toContain("lead@example.com");
    expect(html).not.toContain("+15551234567");
    expect(html).not.toContain("Call me about");
    expect(html).not.toContain("visitor@example.invalid");
  });

  it("keeps a digit-only receipt reference verbatim", async () => {
    const transport = new FixtureEngineTransport({
      leadDetail: { ...receipted, remoteReceiptReference: "202612090001" },
    });
    const result = await readLeadHandoffDetail(transport, scope, "lead-fictional-0001");
    expect(result.data?.receipt.remoteReceiptReference).toBe("202612090001");
  });

  it("denies a handoff recorded on a site outside the authorized scope", async () => {
    const transport = new FixtureEngineTransport({
      leadDetail: { ...receipted, siteUuid: "site-fictional-other" },
    });
    const result = await readLeadHandoffDetail(transport, scope, "lead-fictional-0001");
    expect(result.availability).toEqual({
      code: "permission-denied",
      detail: expect.stringContaining("site-fictional-other"),
    });
    expect(result.data).toBeNull();
  });

  it("maps an authorized read that matched nothing to empty", async () => {
    const transport = new FixtureEngineTransport();
    const result = await readLeadHandoffDetail(transport, scope, "lead-fictional-none");
    expect(result.availability?.code).toBe("empty");
    expect(result.data).toBeNull();
  });

  it("maps an engine denial to permission-denied and renders no content", async () => {
    const result = await readLeadHandoffDetail(
      new DeniedLeadTransport(),
      scope,
      "lead-fictional-0001",
    );
    expect(result.availability).toEqual({
      code: "permission-denied",
      detail: expect.stringContaining("FORBIDDEN"),
    });
    expect(result.data).toBeNull();
  });

  it("maps a transport failure to not-available, never to empty", async () => {
    const transport: EngineReadTransport = new ThrowingEngineTransport();
    const result = await readLeadHandoffDetail(transport, scope, "lead-fictional-0001");
    expect(result.availability?.code).toBe("not-available");
    expect(result.data).toBeNull();
  });
});
