import { renderToString } from "react-dom/server";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cookieJar } from "./stubs/next-server";
import {
  defaultIdentityAnswers,
  ENGINE_URL,
  IDENTITY_URL,
  OFFLINE,
  type IdentityCall,
} from "./stubs/identity-route";
import type { FetchCall } from "./stubs/fetch-route";
import {
  FICTIONAL_ANALYTICS_CONNECTIONS,
  FICTIONAL_ARTIFACTS,
  FICTIONAL_CONTENT_DOCUMENTS,
  FICTIONAL_CONTENT_INSIGHTS,
  FICTIONAL_DECISION_REQUESTS,
  FICTIONAL_DEPLOY_RUNS,
  FICTIONAL_ENHANCEMENT_PROPOSALS,
  FICTIONAL_GEO_OBSERVATIONS,
  FICTIONAL_INSIGHT_EVIDENCE,
  FICTIONAL_LEAD_HANDOFFS,
  FICTIONAL_MARKETING_CONNECTIONS,
  FICTIONAL_METRICS_SNAPSHOTS,
  FICTIONAL_NOT_READY_READINESS,
  FICTIONAL_OPEN_GATES,
  FICTIONAL_READY_READINESS,
  FICTIONAL_RELEASE_ITEMS,
  FICTIONAL_RELEASE_MANIFEST,
  FICTIONAL_SITE,
  FICTIONAL_SOCIAL_ACCOUNTS,
  FICTIONAL_SOCIAL_DRAFTS,
  FICTIONAL_TRANSLATION_POLICY,
} from "./fixtures/engine-transport.fixture";
import ConnectionsPage from "@/app/(operator)/connections/page";
import ContentPage from "@/app/(operator)/content/page";
import LeadsPage from "@/app/(operator)/leads/page";
import LocalesPage from "@/app/(operator)/locales/page";
import MeasurementPage from "@/app/(operator)/measurement/page";
import PerformancePage from "@/app/(operator)/performance/page";
import ReleasePage from "@/app/(operator)/release/page";
import SitesPage from "@/app/(operator)/sites/page";
import SocialPage from "@/app/(operator)/social/page";
import { IdentityGatewayClient } from "@/server/identity-gateway";
import { selectTenant, signIn } from "@/server/session";

/**
 * The three lead-pilot screens read live: the session's token as the bearer
 * and its selected tenant as Part-Id, the site from the membership read, and
 * every outcome of the engine answer rendered in its own state. The network
 * is a scripted identity and engine route over fictional data; nothing is live.
 */

const PAGES: ReadonlyArray<readonly [string, () => Promise<ReactElement>]> = [
  ["sites", () => SitesPage()],
  ["leads", () => LeadsPage()],
  ["connections", () => ConnectionsPage()],
  ["content", () => ContentPage({ searchParams: Promise.resolve({}) })],
  ["release", () => ReleasePage()],
  ["locales", () => LocalesPage()],
  ["measurement", () => MeasurementPage()],
  ["performance", () => PerformancePage()],
  ["social", () => SocialPage()],
];

/** The first engine operation each wired page hits, for the FORBIDDEN test. */
const FORBIDDEN_FIELD: Record<string, string> = {
  sites: "site",
  leads: "leadHandoffList",
  connections: "marketingConnectionsBySite",
  content: "contentDocumentList",
  release: "releaseManifestList",
  locales: "translationPolicyForSite",
  measurement: "analyticsConnectionList",
  performance: "geoObservationList",
  social: "socialPostDraftsBySite",
};

const SITE = FICTIONAL_SITE.siteUuid!;

/** What the scripted engine route answers per operation; a refusal or a dropped connection instead of an answer. */
type EngineAnswer = (operation: string) => Response | typeof OFFLINE;

const frame = (total: number) => ({ pageSize: null, pageNumber: null, total });
const content = (body: unknown): Response => Response.json({ data: body });
const refusedWith = (field: string, code: string): Response =>
  Response.json({ data: { [field]: { error: { code, message: "Fictional denial." } } } });
const listAnswer = (field: string, listField: string, rows: readonly unknown[]): Response =>
  content({ [field]: { ...frame(rows.length), [listField]: rows } });

function readyEngine(): Record<string, Response> {
  return {
    site: content({ site: FICTIONAL_SITE }),
    siteReadiness: content({ siteReadiness: FICTIONAL_READY_READINESS }),
    marketingConnectionsBySite: listAnswer(
      "marketingConnectionsBySite",
      "marketingConnectionList",
      FICTIONAL_MARKETING_CONNECTIONS,
    ),
    leadHandoffList: listAnswer("leadHandoffList", "leadHandoffList", FICTIONAL_LEAD_HANDOFFS),
    contentDocumentList: listAnswer(
      "contentDocumentList",
      "contentDocumentList",
      FICTIONAL_CONTENT_DOCUMENTS,
    ),
    decisionRequestList: listAnswer(
      "decisionRequestList",
      "decisionRequestList",
      FICTIONAL_DECISION_REQUESTS,
    ),
    translationPolicyForSite: content({
      translationPolicyForSite: FICTIONAL_TRANSLATION_POLICY,
    }),
    artifactList: listAnswer("artifactList", "artifactList", FICTIONAL_ARTIFACTS),
    analyticsConnectionList: listAnswer(
      "analyticsConnectionList",
      "analyticsConnectionList",
      FICTIONAL_ANALYTICS_CONNECTIONS,
    ),
    metricsSnapshotList: listAnswer(
      "metricsSnapshotList",
      "metricsSnapshotList",
      FICTIONAL_METRICS_SNAPSHOTS,
    ),
    geoObservationList: listAnswer(
      "geoObservationList",
      "geoObservationList",
      FICTIONAL_GEO_OBSERVATIONS,
    ),
    contentInsightList: listAnswer(
      "contentInsightList",
      "contentInsightList",
      FICTIONAL_CONTENT_INSIGHTS,
    ),
    insightEvidenceForInsight: content({
      insightEvidenceForInsight: FICTIONAL_INSIGHT_EVIDENCE,
    }),
    enhancementProposalList: listAnswer(
      "enhancementProposalList",
      "enhancementProposalList",
      FICTIONAL_ENHANCEMENT_PROPOSALS,
    ),
    releaseManifestList: listAnswer(
      "releaseManifestList",
      "releaseManifestList",
      [FICTIONAL_RELEASE_MANIFEST],
    ),
    releaseManifest: content({ releaseManifest: FICTIONAL_RELEASE_MANIFEST }),
    releaseItemsByManifest: listAnswer(
      "releaseItemsByManifest",
      "releaseItemList",
      FICTIONAL_RELEASE_ITEMS,
    ),
    deployRunsByManifest: listAnswer(
      "deployRunsByManifest",
      "deployRunList",
      FICTIONAL_DEPLOY_RUNS,
    ),
    socialPostDraftsBySite: listAnswer(
      "socialPostDraftsBySite",
      "socialPostDraftList",
      FICTIONAL_SOCIAL_DRAFTS,
    ),
    socialAccountsBySite: listAnswer(
      "socialAccountsBySite",
      "socialAccountConnectionList",
      FICTIONAL_SOCIAL_ACCOUNTS,
    ),
  };
}

/**
 * Replaces global `fetch` with the scripted identity route (the default
 * fictional answers, or silence) and an engine route answering per operation.
 */
function stubStack(engine: EngineAnswer, identityOffline = false): {
  identity: IdentityCall[];
  engine: FetchCall[];
} {
  const identity = defaultIdentityAnswers();
  const identityCalls: IdentityCall[] = [];
  const engineCalls: FetchCall[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as { query: string; variables: Record<string, unknown> };
      const operation = /\{\s*(\w+)/.exec(body.query)?.[1] ?? "";
      const headers = (init.headers ?? {}) as Record<string, string>;
      if (url === ENGINE_URL) {
        engineCalls.push({ url, headers, body: { query: body.query, variables: body.variables } });
        const answer = engine(operation);
        if (answer === OFFLINE) throw new TypeError("fetch failed");
        return answer;
      }
      identityCalls.push({ url, headers, query: body.query, variables: body.variables });
      if (identityOffline) throw new TypeError("fetch failed");
      return new Response(JSON.stringify(identity(operation, body.variables, url)), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }),
  );
  return { identity: identityCalls, engine: engineCalls };
}

async function htmlOf(page: () => Promise<ReactElement>): Promise<string> {
  return renderToString(await page());
}

/** The membership read records the fictional site for the selected tenant. */
function recordSiteForTenant(): void {
  vi.spyOn(IdentityGatewayClient.prototype, "listMemberships").mockResolvedValue([
    { partitionId: "tenant-b", tenantUuid: "tenant-b", siteUuids: [SITE] },
  ]);
}

beforeEach(async () => {
  cookieJar.clear();
  vi.stubEnv("WMS_IDENTITY_URL", IDENTITY_URL);
  vi.stubEnv("WMS_ENGINE_URL", ENGINE_URL);
  vi.stubEnv("WMS_SESSION_KEY", Buffer.alloc(32, 9).toString("base64"));
  stubStack((operation) => readyEngine()[operation] ?? content({ [operation]: null }));
  await signIn("ada@example.test", "Fictional-Pass-1");
  await selectTenant("tenant-b");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("screens whose tenant records no site", () => {
  it.each(PAGES)("%s renders not-connected when the engine lists no site for the tenant", async (_name, render) => {
    const { identity, engine } = stubStack((operation) =>
      operation === "siteList" ? listAnswer("siteList", "siteList", []) : content({}),
    );
    const html = await htmlOf(render);
    expect(html).toContain('data-availability-code="not-connected"');
    expect(html).toContain("No site is recorded for tenant tenant-b");
    expect(engine).toHaveLength(1);
    expect(engine[0]?.body.query).toMatch(/^query SiteListQuery\(/);
    expect(identity.some((call) => call.query.includes("activeTenants") && call.headers["Part-Id"] === "tenant-b")).toBe(true);
  });
});

describe("screens reading the recorded site", () => {
  beforeEach(() => {
    recordSiteForTenant();
  });

  it("sites renders the site record and its readiness, read with the tenant as Part-Id", async () => {
    const { engine } = stubStack((operation) => readyEngine()[operation]!);
    const html = await htmlOf(() => SitesPage());
    expect(html).toContain("https://fictional.example");
    expect(html).toContain("en, de");
    expect(html).toContain("config-fictional-0002");
    expect(html).toContain("approved");
    expect(html).toContain("certified");
    expect(html).not.toContain('data-availability-code=');
    const documents = engine
      .map((call) => (call.body.query.includes("siteReadiness(") ? "siteReadiness" : "site"))
      .sort();
    expect(documents).toEqual(["site", "siteReadiness"]);
    for (const call of engine) {
      expect(call.headers.Authorization).toBe("Bearer fictional-access-token-1");
      expect(call.headers["Part-Id"]).toBe("tenant-b");
      expect(call.body.variables).toEqual(
        call.body.query.includes("siteReadiness(") ? { siteId: SITE } : { siteUuid: SITE },
      );
    }
    expect(html).not.toContain("fictional-access-token");
  });

  it("sites renders blocked with the open gate names beside the site record", async () => {
    stubStack((operation) =>
      operation === "siteReadiness"
        ? content({ siteReadiness: FICTIONAL_NOT_READY_READINESS })
        : readyEngine()[operation]!,
    );
    const html = await htmlOf(() => SitesPage());
    expect(html).toContain('data-availability-code="blocked"');
    expect(html).toContain(FICTIONAL_OPEN_GATES[0]!);
    expect(html).toContain("Marketing Engine");
    expect(html).toContain("not certified");
    expect(html).toContain("https://fictional.example");
  });

  it("leads renders the handoff rows with their receipt state, and keeps the PII gate", async () => {
    const html = await htmlOf(() => LeadsPage());
    expect(html).toContain("lead-fictional-0001");
    expect(html).toContain("receipted");
    expect(html).toContain("awaiting-reconciliation");
    expect(html).toContain("receipt-fictional-0001");
    expect(html).toContain("2 returned");
    expect(html).toContain("Marketing PII permission");
    expect(html).not.toContain('data-availability-code=');
  });

  it("connections renders the mappings with their readiness evidence", async () => {
    const html = await htmlOf(() => ConnectionsPage());
    expect(html).toContain("connection-fictional-0001");
    expect(html).toContain("https://marketing.fictional.example/inbox");
    expect(html).toContain("read-inbox, receipt");
    expect(html).toContain("fictional verification evidence");
    expect(html).toContain("1 mapping");
    expect(html).not.toContain('data-availability-code=');
  });

  it("content renders documents and decisions when the engine answers both lists", async () => {
    const html = await htmlOf(() => ContentPage({ searchParams: Promise.resolve({}) }));
    expect(html).toContain("Fictional getting started");
    expect(html).toContain("fictional-getting-started");
    expect(html).toContain("Fictional pricing");
    expect(html).toContain("localeContent");
    expect(html).toContain("recorded under the signed-in person");
    expect(html).toContain("approved_by is rejected");
    expect(html).not.toContain('data-availability-code=');
  });

  it("content shows a decision outcome from the query and offers the retry on a still-pending row", async () => {
    const html = await htmlOf(() =>
      ContentPage({
        searchParams: Promise.resolve({
          result: "not-recorded",
          message: "Nothing was recorded; try again.",
          form: "decision",
          request: "request-fictional-0001",
          revision: "1",
        }),
      }),
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("Nothing was recorded; try again.");
    expect(html).toContain("Approve again");
    expect(html).toContain('name="requestUuid" value="request-fictional-0001"');
    expect(html).toContain("approved (decision decision-fictional-0001): no decision control");
  });

  it("release renders manifests and the detail of the first one", async () => {
    const html = await htmlOf(() => ReleasePage());
    expect(html).toContain("fictional winter release");
    expect(html).toContain("version-fictional-0001");
    expect(html).toContain("deploy-run-fictional-0001");
    expect(html).toContain("approved_by is rejected");
    expect(html).not.toContain('data-availability-code=');
  });

  it("locales renders the policy and its generated artifacts", async () => {
    const html = await htmlOf(() => LocalesPage());
    expect(html).toContain("policy-fictional-0001");
    expect(html).toContain("de-DE, fr-FR");
    expect(html).toContain("artifact-fictional-0001");
    expect(html).toContain("generated from policy policy-fictional-0001");
    expect(html).not.toContain('data-availability-code=');
  });

  it("measurement renders analytics connections and metrics snapshots", async () => {
    const html = await htmlOf(() => MeasurementPage());
    expect(html).toContain("connection-fictional-0001");
    expect(html).toContain("ga4-fixture-source");
    expect(html).toContain("credential reference credential-ref-fixture-0001");
    expect(html).toContain("snapshot-fictional-0001");
    expect(html).toContain("not certified");
    expect(html).toContain("bing-fixture-source");
    expect(html).not.toContain('data-availability-code=');
  });

  it("performance renders GEO observations, insights and proposals", async () => {
    const html = await htmlOf(() => PerformancePage());
    expect(html).toContain("observation-fictional-0001");
    expect(html).toContain("unavailable");
    expect(html).toContain("insight-fictional-0001");
    expect(html).toContain("metrics_snapshot");
    expect(html).toContain("proposal-fictional-0001");
    expect(html).toContain("proposed text: surface the maintenance window");
    expect(html).not.toContain('data-availability-code=');
  });

  it("social renders drafts and connected accounts", async () => {
    const html = await htmlOf(() => SocialPage());
    expect(html).toContain("draft-fictional-social-0001");
    expect(html).toContain("Fictional launch note");
    expect(html).toContain("@fictional-example");
    expect(html).toContain("credential reference: vault-credential-fictional-0001");
    expect(html).toContain("mastodon (not one of the linked platforms");
    expect(html).not.toContain('data-availability-code=');
  });
});

describe("engine answers", () => {
  beforeEach(() => {
    recordSiteForTenant();
  });

  it("renders empty when the authorized site read matched nothing", async () => {
    stubStack((operation) => (operation === "site" ? content({ site: null }) : content({})));
    const html = await htmlOf(() => SitesPage());
    expect(html).toContain('data-availability-code="empty"');
    expect(html).not.toContain("https://fictional.example");
  });

  it("renders not-connected when the engine lists no Marketing mapping", async () => {
    stubStack((operation) =>
      operation === "marketingConnectionsBySite"
        ? listAnswer("marketingConnectionsBySite", "marketingConnectionList", [])
        : content({}),
    );
    const html = await htmlOf(() => ConnectionsPage());
    expect(html).toContain('data-availability-code="not-connected"');
    expect(html).toContain("no Marketing mapping");
  });

  it("renders empty only after the inbox read returned no leads", async () => {
    stubStack((operation) =>
      operation === "leadHandoffList"
        ? listAnswer("leadHandoffList", "leadHandoffList", [])
        : content({ siteReadiness: null }),
    );
    const html = await htmlOf(() => LeadsPage());
    expect(html).toContain('data-availability-code="empty"');
    expect(html).toContain("returned no leads");
  });

  it.each(PAGES)("%s renders not-available when the engine route refuses the request", async (_name, render) => {
    stubStack(() => Response.json({ detail: "Invalid token" }, { status: 401 }));
    const html = await htmlOf(render);
    expect(html).toContain('data-availability-code="not-available"');
    expect(html).toContain("HTTP 401");
    expect(html).not.toContain("fictional.example");
  });

  it.each(PAGES)("%s renders permission-denied on a FORBIDDEN answer, never empty", async (_name, render) => {
    const field = FORBIDDEN_FIELD[_name]!;
    stubStack((operation) => (operation === field ? refusedWith(field, "FORBIDDEN") : content({})));
    const html = await htmlOf(render);
    expect(html).toContain('data-availability-code="permission-denied"');
    expect(html).toContain("FORBIDDEN");
    expect(html).not.toContain('data-availability-code="empty"');
  });

  it.each(PAGES)("%s renders not-available when the identity service does not answer the claims read", async (_name, render) => {
    stubStack((operation) => readyEngine()[operation]!, true);
    const html = await htmlOf(render);
    expect(html).toContain('data-availability-code="not-available"');
    expect(html).toContain("did not answer the me query");
  });

  it.each(PAGES)("%s stays blocked and names the engine route that is not configured", async (_name, render) => {
    vi.stubEnv("WMS_ENGINE_URL", "engine");
    const { engine } = stubStack((operation) => readyEngine()[operation]!);
    const html = await htmlOf(render);
    expect(html).toContain('data-availability-code="blocked"');
    expect(html).toContain("WMS_ENGINE_URL must be an absolute http(s) URL.");
    expect(engine).toHaveLength(0);
  });
});
