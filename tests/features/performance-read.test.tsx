import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  FICTIONAL_CONTENT_INSIGHTS,
  FICTIONAL_ENHANCEMENT_PROPOSALS,
  FICTIONAL_GEO_OBSERVATIONS,
  FICTIONAL_INSIGHT_EVIDENCE,
  FixtureEngineTransport,
  ThrowingEngineTransport,
} from "../fixtures/engine-transport.fixture";
import {
  insightViewFor,
  observationViewFor,
  proposalViewFor,
  readPerformanceView,
} from "@/features/performance/read";
import {
  ContentInsightsPanel,
  EnhancementProposalsPanel,
  GeoObservationsPanel,
} from "@/features/performance/panels";
import type { AuthorizedScope } from "@/types/gateway";

const scope: AuthorizedScope = {
  status: "authorized",
  partitionId: "part-a",
  tenantUuid: "tenant-a",
  siteUuid: "site-fictional-0001",
  capabilities: [],
};

describe("readPerformanceView", () => {
  it("renders observations, insights and proposals from the fixture transport", async () => {
    const result = await readPerformanceView({
      scope,
      transport: new FixtureEngineTransport({
        geoObservations: FICTIONAL_GEO_OBSERVATIONS,
        contentInsights: FICTIONAL_CONTENT_INSIGHTS,
        insightEvidenceRows: FICTIONAL_INSIGHT_EVIDENCE,
        enhancementProposals: FICTIONAL_ENHANCEMENT_PROPOSALS,
      }),
    });
    expect(result.availability).toBeNull();
    expect(result.data?.observations?.rows[0]).toMatchObject({
      observationUuid: "observation-fictional-0001",
      status: "unavailable",
      queryCohort: "fictional-cohort-maintenance",
    });
    expect(result.data?.insights?.rows[0]?.hypothesis).toContain("Fictional hypothesis");
    expect(result.data?.proposals?.rows[0]).toMatchObject({
      proposalUuid: "proposal-fictional-0001",
      status: "draft",
      insightUuid: "insight-fictional-0001",
    });
    expect(result.data?.proposals?.returnedRows).toBe(1);
  });

  it("maps a transport failure to not-available and an empty read to empty", async () => {
    const thrown = await readPerformanceView({
      scope,
      transport: new ThrowingEngineTransport(),
    });
    expect(thrown.availability?.code).toBe("not-available");
    expect(thrown.data).toBeNull();

    const empty = await readPerformanceView({ scope, transport: new FixtureEngineTransport({}) });
    expect(empty.availability?.code).toBe("empty");
  });
});

describe("E-ANA-01 GEO observation rendering", () => {
  const unavailable = observationViewFor(FICTIONAL_GEO_OBSERVATIONS[0]!);
  const cited = observationViewFor(FICTIONAL_GEO_OBSERVATIONS[1]!);

  it("renders an unavailable observation's status label and never a numeric score", () => {
    expect(unavailable.status).toBe("unavailable");
    const html = renderToString(
      <GeoObservationsPanel view={{ rows: [unavailable], returnedRows: 1 }} />,
    );
    expect(html).toContain("unavailable");
    expect(html).not.toMatch(/score/i);
    expect(html).toContain("no citation reference recorded");
  });

  it("renders a cited observation's citations and evidence notes exactly as recorded", () => {
    expect(cited.citations).toEqual({ recorded: true, values: ["citation-fictional-0001"] });
    const html = renderToString(
      <GeoObservationsPanel view={{ rows: [cited], returnedRows: 1 }} />,
    );
    expect(html).toContain("citation-fictional-0001");
    expect(html).toContain("fictional observation evidence");
  });
});

describe("E-ANA-01 insight rendering", () => {
  const insight = insightViewFor(FICTIONAL_CONTENT_INSIGHTS[0]!);

  it("renders the windows and confounder notes verbatim with paid/social attached", () => {
    expect(insight.baseline).toEqual({
      recorded: true,
      label: "2026-11-25T00:00:00Z — 2026-12-02T00:00:00Z",
    });
    expect(insight.comparison.recorded).toBe(true);
    const html = renderToString(
      <ContentInsightsPanel view={{ rows: [insight], returnedRows: 1 }} />,
    );
    expect(html).toContain("2026-12-02T00:00:00Z — 2026-12-09T00:00:00Z");
    expect(html).toContain("fictional paid campaign");
    expect(html).toContain("fictional social ref spike");
  });

  it("renders evidence rows verbatim when the join read returns them; renders no evidence rows recorded otherwise; never derives a count", () => {
    const noEvidenceHtml = renderToString(
      <ContentInsightsPanel view={{ rows: [insight], returnedRows: 1 }} />,
    );
    expect(noEvidenceHtml).toContain("no evidence rows recorded");
    expect(noEvidenceHtml).not.toMatch(/evidence count[: ]\s*\d/);
    const withEvidence = insightViewFor(FICTIONAL_CONTENT_INSIGHTS[0]!, [
      { evidenceType: "metrics_snapshot", evidenceUuid: "ms-fictional-0001" },
      { evidenceType: "geo_observation", evidenceUuid: "geo-fictional-0001" },
    ]);
    const withEvidenceHtml = renderToString(
      <ContentInsightsPanel view={{ rows: [withEvidence], returnedRows: 1 }} />,
    );
    expect(withEvidenceHtml).toContain("metrics_snapshot");
    expect(withEvidenceHtml).toContain("ms-fictional-0001");
    expect(withEvidenceHtml).toContain("geo_observation");
    expect(withEvidenceHtml).toContain("geo-fictional-0001");
    expect(withEvidenceHtml).not.toMatch(/evidence count[: ]\s*\d/);
  });

  it("renders a partial window as not recorded, never as zero", () => {
    const partial = insightViewFor(FICTIONAL_CONTENT_INSIGHTS[0]!);
    const bare = insightViewFor({
      ...FICTIONAL_CONTENT_INSIGHTS[0]!,
      baselineWindowEnd: null,
      comparisonWindowEnd: null,
    });
    expect(partial.baseline.recorded).toBe(true);
    expect(bare.baseline).toEqual({ recorded: false, label: "not recorded" });
    expect(bare.comparison).toEqual({ recorded: false, label: "not recorded" });
    const html = renderToString(
      <ContentInsightsPanel view={{ rows: [bare], returnedRows: 1 }} />,
    );
    expect(html).toContain("not recorded");
  });
});

describe("E-ANA-01 proposal rendering", () => {
  it("renders the decision status, proposed text, limitations and bound references", () => {
    const proposal = proposalViewFor(FICTIONAL_ENHANCEMENT_PROPOSALS[0]!);
    expect(proposal.status).toBe("draft");
    const html = renderToString(
      <EnhancementProposalsPanel view={{ rows: [proposal], returnedRows: 1 }} />,
    );
    expect(html).toContain("draft");
    expect(html).toContain("surface the maintenance window on the help page");
    expect(html).toContain("fictional limitation");
    expect(html).toContain("insight-fictional-0001");
    expect(html).toContain("version-fictional-0004");
    expect(html).not.toContain("approved_by");
  });

  it("renders an unbound target version as not recorded, never as invented", () => {
    const proposal = proposalViewFor(FICTIONAL_ENHANCEMENT_PROPOSALS[0]!);
    expect(proposal.targetContentVersionUuid).toBeNull();
    const html = renderToString(
      <EnhancementProposalsPanel view={{ rows: [proposal], returnedRows: 1 }} />,
    );
    expect(html).toContain("not recorded");
  });
});
