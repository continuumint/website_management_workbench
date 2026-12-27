import { renderToString } from "react-dom/server";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { cookieJar } from "../stubs/next-server";
import { defaultIdentityAnswers, ENGINE_URL, IDENTITY_URL, platformCaller, stubIdentityRoute } from "../stubs/identity-route";
import { FICTIONAL_READY_READINESS, FICTIONAL_SITE } from "../fixtures/engine-transport.fixture";
import ConnectionsPage from "@/app/(operator)/connections/page";
import ContentPage from "@/app/(operator)/content/page";
import LeadsPage from "@/app/(operator)/leads/page";
import LocalesPage from "@/app/(operator)/locales/page";
import MeasurementPage from "@/app/(operator)/measurement/page";
import OverviewPage from "@/app/(operator)/overview/page";
import PerformancePage from "@/app/(operator)/performance/page";
import ReleasePage from "@/app/(operator)/release/page";
import SitesPage from "@/app/(operator)/sites/page";
import SocialPage from "@/app/(operator)/social/page";
import type * as CapabilityGuardsModule from "@/server/capability-guards";
import { SCREEN_DENIED_REASON, requireScreenKind, type ScreenKindResult } from "@/server/capability-guards";
import type * as SessionModule from "@/server/session";
import { getSession, selectTenant, signIn, type Session } from "@/server/session";
import { AVAILABILITY_LABELS } from "@/types/availability";

/**
 * What a test puts in place of the session the page reads and of the guard's
 * answer. Left at null, the real one runs, so the last two tests exercise the
 * real guard against the scripted identity route.
 */
const scripted = vi.hoisted(() => ({
  session: null as Session | null,
  verdict: null as ScreenKindResult | null,
}));

vi.mock("@/server/session", async (importOriginal) => {
  const actual = await importOriginal<typeof SessionModule>();
  return { ...actual, getSession: () => scripted.session ?? actual.getSession() };
});

vi.mock("@/server/capability-guards", async (importOriginal) => {
  const actual = await importOriginal<typeof CapabilityGuardsModule>();
  return {
    ...actual,
    requireScreenKind: (session: Session) => scripted.verdict ?? actual.requireScreenKind(session),
  };
});

const SCREENS: ReadonlyArray<readonly [string, () => Promise<ReactElement>]> = [
  ["sites", () => SitesPage()],
  ["leads", () => LeadsPage()],
  ["connections", () => ConnectionsPage()],
  ["content", () => ContentPage({ searchParams: Promise.resolve({}) })],
  ["release", () => ReleasePage()],
  ["locales", () => LocalesPage()],
  ["measurement", () => MeasurementPage()],
  ["performance", () => PerformancePage()],
  ["social", () => SocialPage()],
  ["overview", () => OverviewPage()],
];

const DENIED: ScreenKindResult = { kind: "denied", reason: SCREEN_DENIED_REASON };

/** The signed-in session of Ada Admin; a test adds the tenant it works in. */
const SIGNED_IN = {
  status: "signed-in",
  subject: "account-1",
  username: "Ada Admin",
  email: "ada@example.test",
  expiresAt: Date.now() + 3_600_000,
} as const;

/** The two service routes and the session key a signed-in session needs. */
function configure(): void {
  vi.stubEnv("WMS_IDENTITY_URL", IDENTITY_URL);
  vi.stubEnv("WMS_ENGINE_URL", ENGINE_URL);
  vi.stubEnv("WMS_SESSION_KEY", Buffer.alloc(32, 9).toString("base64"));
}

async function htmlOf(page: () => Promise<ReactElement>): Promise<string> {
  return renderToString(await page());
}

afterEach(() => {
  scripted.session = null;
  scripted.verdict = null;
  cookieJar.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/**
 * W-08: every operator screen asks the guard before it reads anything and
 * shows the notice the guard returns. The first two tests script the guard's
 * answer, which proves a screen honours it. The last two run the real guard
 * against a scripted identity route. The network is fictional; nothing is
 * live.
 */
describe("operator screens and the screen guard", () => {
  it("shows a tenant administrator of another tenant permission denied, with no site content", async () => {
    scripted.session = { ...SIGNED_IN, tenant: "tenant-a" };
    scripted.verdict = DENIED;
    const html = await htmlOf(() => SitesPage());
    expect(html).toContain('data-availability-code="permission-denied"');
    expect(html).toContain(AVAILABILITY_LABELS["permission-denied"]);
    expect(html).toContain(SCREEN_DENIED_REASON);
    expect(html).not.toContain("Sites / assistant setup");
    expect(html).not.toContain("Site record");
  });

  it("shows a signed-in account without a membership permission denied on /sites", async () => {
    scripted.session = { ...SIGNED_IN, tenant: null };
    scripted.verdict = DENIED;
    const html = await htmlOf(() => SitesPage());
    expect(html).toContain('data-availability-code="permission-denied"');
    expect(html).not.toContain("Site record");
  });

  it("lets a platform administrator through on /sites, where the site record renders", async () => {
    configure();
    // The identity route answers `me` with the platform role. The engine route
    // answers the site reads that follow.
    stubIdentityRoute(
      defaultIdentityAnswers({
        me: platformCaller(),
        siteList: { data: { siteList: { siteList: [{ siteUuid: FICTIONAL_SITE.siteUuid }] } } },
        site: { data: { site: FICTIONAL_SITE } },
        siteReadiness: { data: { siteReadiness: FICTIONAL_READY_READINESS } },
      }),
    );
    await signIn("ada@example.test", "Fictional-Pass-1");
    await selectTenant("tenant-a");

    expect(await requireScreenKind(await getSession())).toEqual({
      kind: "permitted",
      screenKind: "platform-admin",
      subject: "account-1",
    });
    const html = await htmlOf(() => SitesPage());
    expect(html).toContain("Sites / assistant setup");
    expect(html).toContain("https://fictional.example");
    expect(html).not.toContain('data-availability-code="permission-denied"');
  });

  it("denies an account that the identity service refuses for the chosen tenant on every operator screen, before any engine request", async () => {
    configure();
    const calls = stubIdentityRoute(
      defaultIdentityAnswers({ me: { errors: [{ message: "Caller may not enter this tenant" }] } }),
    );
    await signIn("ada@example.test", "Fictional-Pass-1");
    await selectTenant("tenant-b");

    for (const [name, render] of SCREENS) {
      const html = await htmlOf(render);
      expect(html, name).toContain('data-availability-code="permission-denied"');
      expect(html, name).toContain(SCREEN_DENIED_REASON);
    }
    expect(calls.filter((call) => call.url === ENGINE_URL)).toHaveLength(0);
  });
});
