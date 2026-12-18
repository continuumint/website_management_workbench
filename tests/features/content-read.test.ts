import { describe, expect, it } from "vitest";

import {
  FICTIONAL_CONTENT_DOCUMENTS,
  FICTIONAL_CONTENT_VERSIONS,
  FICTIONAL_DECISION_REQUESTS,
  FICTIONAL_NOT_READY_READINESS,
  FICTIONAL_OPEN_GATES,
  FICTIONAL_SITE,
  FixtureEngineTransport,
  ThrowingEngineTransport,
} from "../fixtures/engine-transport.fixture";
import {
  DECISION_IDENTITY_NOTE,
  readContentDocumentsView,
  readContentVersionLineage,
  readDecisionQueueView,
} from "@/features/content/read";
import { screenAvailability } from "@/lib/availability-mapping";
import type { AuthorizedScope } from "@/types/gateway";

const scope: AuthorizedScope = {
  status: "authorized",
  partitionId: "part-a",
  tenantUuid: "tenant-a",
  siteUuid: FICTIONAL_SITE.siteUuid!,
  capabilities: [],
};

describe("readContentDocumentsView", () => {
  it("renders documents scoped to the authorized site", async () => {
    const result = await readContentDocumentsView({
      scope,
      transport: new FixtureEngineTransport({ contentDocuments: FICTIONAL_CONTENT_DOCUMENTS }),
    });
    expect(result.availability).toBeNull();
    expect(result.data?.returnedRows).toBe(2);
    expect(result.data?.rows[0]).toMatchObject({
      documentUuid: "document-fictional-0001",
      slug: "fictional-getting-started",
      documentType: "page",
      revision: 5,
    });
  });

  it("maps zero documents after a successful authorized read to empty, never zero", async () => {
    const result = await readContentDocumentsView({
      scope,
      transport: new FixtureEngineTransport({ contentDocuments: [] }),
    });
    expect(result.availability?.code).toBe("empty");
    expect(result.data).toBeNull();
  });

  it("maps a transport failure to not-available, never to a count", async () => {
    const result = await readContentDocumentsView({
      scope,
      transport: new ThrowingEngineTransport(),
    });
    expect(result.availability?.code).toBe("not-available");
    expect(result.data).toBeNull();
  });

  it("maps FORBIDDEN to permission-denied, distinct from failed", async () => {
    const result = await readContentDocumentsView({
      scope,
      transport: new FixtureEngineTransport({
        contentDocumentsError: { code: "FORBIDDEN", message: "Fictional denial." },
      }),
    });
    expect(result.availability?.code).toBe("permission-denied");
  });

  it("degrades an unclassified engine code to failed", async () => {
    const result = await readContentDocumentsView({
      scope,
      transport: new FixtureEngineTransport({
        contentDocumentsError: { code: "CONTENT_MYSTERY", message: "Fictional mystery." },
      }),
    });
    expect(result.availability?.code).toBe("failed");
  });
});

describe("readContentVersionLineage", () => {
  it("renders the locale and content-hash lineage per version", async () => {
    const result = await readContentVersionLineage({
      scope,
      transport: new FixtureEngineTransport({ contentVersions: FICTIONAL_CONTENT_VERSIONS }),
      documentUuid: "document-fictional-0001",
    });
    expect(result.availability).toBeNull();
    expect(result.data?.returnedRows).toBe(2);
    expect(result.data?.rows).toEqual([
      {
        versionUuid: "version-fictional-0001",
        documentUuid: "document-fictional-0001",
        localeContentUuid: "locale-content-fictional-0001",
        locale: "en",
        versionNo: 1,
        contentHash: "sha256-fictional-content-0001",
        sourceType: "workbench",
        sourceRef: "session-fictional-0001",
        createdBy: "agent-fictional-runtime",
        createdAt: "2026-12-05T08:10:00Z",
      },
      {
        versionUuid: "version-fictional-0002",
        documentUuid: "document-fictional-0001",
        localeContentUuid: "locale-content-fictional-0001",
        locale: "en",
        versionNo: 2,
        contentHash: "sha256-fictional-content-0002",
        sourceType: "import",
        sourceRef: "commit-fictional-0002",
        createdBy: "import-writer-fictional",
        createdAt: "2026-12-07T08:00:00Z",
      },
    ]);
  });

  it("maps a transport failure to not-available", async () => {
    const result = await readContentVersionLineage({
      scope,
      transport: new ThrowingEngineTransport(),
      documentUuid: "document-fictional-0001",
    });
    expect(result.availability?.code).toBe("not-available");
    expect(result.data).toBeNull();
  });
});

describe("readDecisionQueueView", () => {
  it("renders subject, subject hash, status and requestedBy per request", async () => {
    const result = await readDecisionQueueView({
      scope,
      transport: new FixtureEngineTransport({
        decisionRequests: FICTIONAL_DECISION_REQUESTS,
      }),
    });
    expect(result.data?.rows[0]).toMatchObject({
      requestUuid: "request-fictional-0001",
      subjectType: "localeContent",
      subjectUuid: "locale-content-fictional-0001",
      subjectHash: "sha256-fictional-subject-0001",
      requestedBy: "agent-fictional-runtime",
      status: "pending",
      resolvedDecisionUuid: null,
    });
  });

  it("carries the human-identity note, not a working control", async () => {
    const result = await readDecisionQueueView({
      scope,
      transport: new FixtureEngineTransport({
        decisionRequests: FICTIONAL_DECISION_REQUESTS,
      }),
    });
    expect(result.data?.identityNote).toBe(DECISION_IDENTITY_NOTE);
    expect(DECISION_IDENTITY_NOTE).toContain("recorded under the signed-in person");
    expect(DECISION_IDENTITY_NOTE).toContain("approved_by is rejected");
  });

  it("carries the decision binding of a row only while the request is pending", async () => {
    const result = await readDecisionQueueView({
      scope,
      transport: new FixtureEngineTransport({
        decisionRequests: FICTIONAL_DECISION_REQUESTS,
      }),
    });
    const [pending, decided] = result.data?.rows ?? [];
    expect(pending).toMatchObject({ requestUuid: "request-fictional-0001", status: "pending", revision: 1 });
    expect(pending?.binding).toEqual({
      requestUuid: "request-fictional-0001",
      subjectHash: "sha256-fictional-subject-0001",
      expectedRevision: 1,
    });
    expect(decided).toMatchObject({ requestUuid: "request-fictional-0002", status: "approved", revision: 2 });
    expect(decided?.binding).toBeNull();
  });

  it("maps open readiness gates to blocked before any decision recording", async () => {
    const result = await readDecisionQueueView({
      scope,
      transport: new FixtureEngineTransport({
        decisionRequests: FICTIONAL_DECISION_REQUESTS,
        siteReadiness: FICTIONAL_NOT_READY_READINESS,
      }),
    });
    expect(result.availability?.code).toBe("blocked");
    expect(result.availability?.detail).toContain(FICTIONAL_OPEN_GATES[0]);
    expect(result.data?.rows).toHaveLength(2);
  });
});

describe("content screen availability mapping", () => {
  it("maps the pending gateway confirmation to blocked on content", () => {
    const resolved = screenAvailability("content", { kind: "gateway-confirmation-pending" });
    expect(resolved?.code).toBe("blocked");
    expect(resolved?.detail).toContain("Phase-0 gateway confirmation");
  });
});
