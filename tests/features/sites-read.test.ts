import { describe, expect, it } from "vitest";

import {
  FICTIONAL_NOT_READY_READINESS,
  FICTIONAL_OPEN_GATES,
  FICTIONAL_READY_READINESS,
  FICTIONAL_SITE,
  FixtureEngineTransport,
  ThrowingEngineTransport,
} from "../fixtures/engine-transport.fixture";
import { readSitesView } from "@/features/sites/read";
import type { AuthorizedScope } from "@/types/gateway";

const scope: AuthorizedScope = {
  status: "authorized",
  partitionId: "part-a",
  tenantUuid: "tenant-a",
  siteUuid: FICTIONAL_SITE.siteUuid!,
  capabilities: [],
};

describe("readSitesView availability mapping", () => {
  it("maps a NOT-READY readiness to blocked with the gate name visible", async () => {
    const result = await readSitesView({
      scope,
      transport: new FixtureEngineTransport({
        site: FICTIONAL_SITE,
        siteReadiness: FICTIONAL_NOT_READY_READINESS,
      }),
    });
    expect(result.availability?.code).toBe("blocked");
    expect(result.availability?.detail).toContain(FICTIONAL_OPEN_GATES[0]!);
    expect(result.availability?.detail).toContain("Marketing Engine");
    expect(result.data?.readiness?.intakeCertified).toBe(false);
  });

  it("renders content with no availability when readiness is ready", async () => {
    const result = await readSitesView({
      scope,
      transport: new FixtureEngineTransport({
        site: FICTIONAL_SITE,
        siteReadiness: FICTIONAL_READY_READINESS,
      }),
    });
    expect(result.availability).toBeNull();
    expect(result.data?.site.origin).toBe("https://fictional.example");
    expect(result.data?.site.allowedLocales).toEqual({ recorded: true, values: ["en", "de"] });
    expect(result.data?.readiness?.openGates).toEqual([]);
  });

  it("maps a transport failure to not-available and never to empty", async () => {
    const result = await readSitesView({ scope, transport: new ThrowingEngineTransport() });
    expect(result.availability?.code).toBe("not-available");
    expect(result.data).toBeNull();
  });

  it("maps FORBIDDEN to permission-denied, distinct from a failed read", async () => {
    const result = await readSitesView({
      scope,
      transport: new FixtureEngineTransport({
        siteError: { code: "FORBIDDEN", message: "Fictional denial." },
      }),
    });
    expect(result.availability?.code).toBe("permission-denied");
    expect(result.availability?.code).not.toBe("failed");
    expect(result.availability?.detail).toContain("FORBIDDEN");
  });

  it("degrades an unclassified engine code to failed with the engine's message", async () => {
    const result = await readSitesView({
      scope,
      transport: new FixtureEngineTransport({
        siteError: { code: "ENGINE_INTERNAL", message: "Fictional internal failure." },
      }),
    });
    expect(result.availability?.code).toBe("failed");
    expect(result.availability?.detail).toContain("Fictional internal failure.");
  });

  it("maps a null site payload with no error to empty only after a successful read", async () => {
    const result = await readSitesView({
      scope,
      transport: new FixtureEngineTransport({ site: null }),
    });
    expect(result.availability?.code).toBe("empty");
  });

  it("surfaces a readiness read failure beside the site data without blocking", async () => {
    const inner = new FixtureEngineTransport({ site: FICTIONAL_SITE });
    const transport: Parameters<typeof readSitesView>[0]["transport"] = {
      async ping() {
        return inner.ping();
      },
      async readSite() {
        return inner.readSite();
      },
      async readSiteList() {
        return inner.readSiteList();
      },
      async readAssistantConfigVersions() {
        return inner.readAssistantConfigVersions();
      },
      async readMarketingConnections() {
        return inner.readMarketingConnections();
      },
      async readLeadHandoff() {
        return inner.readLeadHandoff();
      },
      async readLeadHandoffList() {
        return inner.readLeadHandoffList();
      },
      async readSiteReadiness() {
        throw new Error("Fictional transport offline: no network path exists in tests.");
      },
      async readStateTransitions() {
        return inner.readStateTransitions();
      },
      async readContentDocument() {
        return inner.readContentDocument();
      },
      async readContentDocumentList() {
        return inner.readContentDocumentList();
      },
      async readContentDocumentVersions() {
        return inner.readContentDocumentVersions();
      },
      async readDecisionRequestList() {
        return inner.readDecisionRequestList();
      },
      async readReleaseManifest() {
        return inner.readReleaseManifest();
      },
      async readReleaseManifestList() {
        return inner.readReleaseManifestList();
      },
      async readReleaseItemsByManifest() {
        return inner.readReleaseItemsByManifest();
      },
      async readDeployRunsByManifest() {
        return inner.readDeployRunsByManifest();
      },
      async readTranslationPolicyForSite() {
        return inner.readTranslationPolicyForSite();
      },
      async readArtifactList() {
        return inner.readArtifactList();
      },
      async readAnalyticsConnectionList() {
        return inner.readAnalyticsConnectionList();
      },
      async readMetricsSnapshotList() {
        return inner.readMetricsSnapshotList();
      },
      async readGeoObservationList() {
        return inner.readGeoObservationList();
      },
      async readContentInsightList() {
        return inner.readContentInsightList();
      },
      async readEnhancementProposalList() {
        return inner.readEnhancementProposalList();
      },
      async readGithubRepositoryList() {
        return inner.readGithubRepositoryList();
      },
      async readDomainAssignmentList() {
        return inner.readDomainAssignmentList();
      },
      async readSocialPostDrafts() {
        return inner.readSocialPostDrafts();
      },
      async readSocialPostVersions() {
        return inner.readSocialPostVersions();
      },
      async readSocialPublications() {
        return inner.readSocialPublications();
      },
      async readSocialAccounts() {
        return inner.readSocialAccounts();
      },
      async readInsightEvidenceForInsight() {
        return inner.readInsightEvidenceForInsight();
      },
    };
    const result = await readSitesView({ scope, transport });
    expect(result.data?.site.origin).toBe("https://fictional.example");
    expect(result.data?.readiness).toBeNull();
  });
});

