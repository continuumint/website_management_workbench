import { renderToString } from "react-dom/server";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cookieJar, redirectTarget } from "./stubs/next-server";
import { defaultIdentityAnswers, OFFLINE, stubIdentityRoute } from "./stubs/identity-route";
import ConnectionsPage from "@/app/(operator)/connections/page";
import ContentPage from "@/app/(operator)/content/page";
import ConsoleLayout from "@/app/(operator)/layout";
import LeadsPage from "@/app/(operator)/leads/page";
import LocalesPage from "@/app/(operator)/locales/page";
import MeasurementPage from "@/app/(operator)/measurement/page";
import OverviewPage from "@/app/(operator)/overview/page";
import PerformancePage from "@/app/(operator)/performance/page";
import ReleasePage from "@/app/(operator)/release/page";
import SitesPage from "@/app/(operator)/sites/page";
import SocialPage from "@/app/(operator)/social/page";
import ScopePage from "@/app/scope/page";
import SignInPage from "@/app/(auth)/sign-in/page";
import SignInMfaPage from "@/app/(auth)/sign-in/mfa/page";
import {
  ENGINE_READS_DISCONNECTED_REASON,
  MFA_MESSAGES,
  selectTenant,
  SESSION_PENDING_REASON,
  signIn,
  SIGN_IN_MESSAGES,
} from "@/server/session";
import { AVAILABILITY_LABELS } from "@/types/availability";

/**
 * The console routes withhold their engine reads: blocked with the pending
 * reason while sign-in is not configured, and blocked with the reason that
 * names the unwired reads once a session is signed in. No page shows a token.
 * The network is the scripted fictional identity route; nothing is live.
 */
const CONSOLE_PAGES: ReadonlyArray<[string, () => Promise<ReactElement>]> = [
  ["sites", () => SitesPage()],
  ["leads", () => LeadsPage()],
  ["connections", () => ConnectionsPage()],
  ["content", () => ContentPage()],
  ["release", () => ReleasePage()],
  ["locales", () => LocalesPage()],
  ["measurement", () => MeasurementPage()],
  ["performance", () => PerformancePage()],
  ["social", () => SocialPage()],
  ["overview", () => OverviewPage()],
];

const ROUTES = {
  WMS_IDENTITY_URL: "http://identity.test/wmi-local/identity_graphql",
  WMS_ENGINE_URL: "http://engine.test/wme-local/website_management_graphql",
  WMS_SESSION_KEY: Buffer.alloc(32, 9).toString("base64"),
};

async function htmlOf(page: () => Promise<ReactElement>): Promise<string> {
  return renderToString(await page());
}

beforeEach(() => {
  cookieJar.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("console routes without a configured identity route", () => {
  it.each(CONSOLE_PAGES)("%s stays blocked with the pending reason and sends no request", async (_name, render) => {
    vi.stubEnv("WMS_IDENTITY_URL", undefined);
    vi.stubEnv("WMS_ENGINE_URL", undefined);
    const calls = stubIdentityRoute(defaultIdentityAnswers());
    const html = await htmlOf(render);
    expect(html).toContain('data-availability-code="blocked"');
    expect(html).toContain(AVAILABILITY_LABELS.blocked);
    expect(html).toContain(SESSION_PENDING_REASON);
    expect(html).toContain("dispatches no engine read");
    expect(calls).toHaveLength(0);
  });
});

describe("console routes with a signed-in session", () => {
  beforeEach(async () => {
    for (const [name, value] of Object.entries(ROUTES)) vi.stubEnv(name, value);
    stubIdentityRoute(defaultIdentityAnswers());
    await signIn("ada@example.test", "Fictional-Pass-1");
  });

  it.each(CONSOLE_PAGES)("%s stays blocked, names the unwired reads and shows no token", async (_name, render) => {
    const html = await htmlOf(render);
    expect(html).toContain('data-availability-code="blocked"');
    expect(html).toContain(ENGINE_READS_DISCONNECTED_REASON);
    expect(html).not.toContain("fictional-access-token");
    expect(html).not.toContain("fictional-refresh-token");
    expect(html).not.toContain("ada@example.test");
  });

  it("the leads route still states the missing Marketing PII permission", async () => {
    const html = await htmlOf(() => LeadsPage());
    expect(html).toContain("Marketing PII permission");
  });

  it("the content route still states the human-identity decision note", async () => {
    const html = await htmlOf(() => ContentPage());
    expect(html).toContain("recorded under the signed-in person");
    expect(html).toContain("approved_by is rejected");
  });

  it("the overview names the chosen tenant with a link back to the tenant choice", async () => {
    await selectTenant("tenant-b");
    const html = await htmlOf(() => OverviewPage());
    expect(html).toContain("tenant-b");
    expect(html).toContain('href="/scope"');
  });

  it("the console layout sends a session without a tenant to the scope page", async () => {
    const error = await ConsoleLayout({ children: null }).catch((thrown: unknown) => thrown);
    expect(redirectTarget(error)).toBe("/scope");
  });

  it("the console layout lets a session with a chosen tenant through", async () => {
    await selectTenant("tenant-b");
    expect(await ConsoleLayout({ children: "page" })).toBe("page");
  });
});

describe("console layout without a session", () => {
  it("sends a visitor without a cookie to sign in", async () => {
    for (const [name, value] of Object.entries(ROUTES)) vi.stubEnv(name, value);
    const error = await ConsoleLayout({ children: null }).catch((thrown: unknown) => thrown);
    expect(redirectTarget(error)).toBe("/sign-in");
  });

  it("renders the console while sign-in is not configured", async () => {
    vi.stubEnv("WMS_IDENTITY_URL", undefined);
    vi.stubEnv("WMS_ENGINE_URL", undefined);
    expect(await ConsoleLayout({ children: "page" })).toBe("page");
  });
});

describe("sign-in page", () => {
  it("shows the pending panel and no form while sign-in is not configured", async () => {
    vi.stubEnv("WMS_IDENTITY_URL", undefined);
    vi.stubEnv("WMS_ENGINE_URL", undefined);
    const html = await htmlOf(() => SignInPage({ searchParams: Promise.resolve({}) }));
    expect(html).toContain(SESSION_PENDING_REASON);
    expect(html).not.toContain('data-testid="sign-in-form"');
  });

  it("shows empty email and password fields", async () => {
    for (const [name, value] of Object.entries(ROUTES)) vi.stubEnv(name, value);
    const html = await htmlOf(() => SignInPage({ searchParams: Promise.resolve({}) }));
    expect(html).toContain('data-testid="sign-in-form"');
    expect(html).toContain('name="email"');
    expect(html).toContain('name="password"');
    expect(html).not.toMatch(/<input[^>]*\svalue=/);
  });

  it("shows the plan message for a rejected sign-in and nothing from the server", async () => {
    for (const [name, value] of Object.entries(ROUTES)) vi.stubEnv(name, value);
    const html = await htmlOf(() =>
      SignInPage({ searchParams: Promise.resolve({ error: "rejected", returnTo: "/leads" }) }),
    );
    expect(html).toContain(SIGN_IN_MESSAGES.rejected);
    expect(html).not.toContain("Login failed");
    expect(html).toContain('name="returnTo" value="/leads"');
  });

  it("names an unreachable identity service instead of blaming the credentials", async () => {
    for (const [name, value] of Object.entries(ROUTES)) vi.stubEnv(name, value);
    const html = await htmlOf(() =>
      SignInPage({ searchParams: Promise.resolve({ error: "unreachable" }) }),
    );
    expect(html).toContain(SIGN_IN_MESSAGES.unreachable);
    expect(html).not.toContain(SIGN_IN_MESSAGES.rejected);
  });

  it("sends a signed-in visitor on to the page they came from", async () => {
    for (const [name, value] of Object.entries(ROUTES)) vi.stubEnv(name, value);
    stubIdentityRoute(defaultIdentityAnswers());
    await signIn("ada@example.test", "Fictional-Pass-1");
    await selectTenant("tenant-b");
    const error = await SignInPage({
      searchParams: Promise.resolve({ returnTo: "/leads?site=1" }),
    }).catch((thrown: unknown) => thrown);
    expect(redirectTarget(error)).toBe("/leads?site=1");
  });

  it("sends a signed-in visitor without a tenant to the scope page", async () => {
    for (const [name, value] of Object.entries(ROUTES)) vi.stubEnv(name, value);
    stubIdentityRoute(defaultIdentityAnswers());
    await signIn("ada@example.test", "Fictional-Pass-1");
    const error = await SignInPage({ searchParams: Promise.resolve({}) }).catch(
      (thrown: unknown) => thrown,
    );
    expect(redirectTarget(error)).toBe("/scope");
  });
});

describe("one-time code page", () => {
  const MFA_REQUIRED = {
    data: {
      login: {
        authToken: null,
        refreshToken: null,
        requiresMfa: true,
        mfaSessionToken: "fictional-one-time-token",
        mfaFactors: [{ id: "factor-1", type: "TOTP", enabled: true }],
      },
    },
  };

  async function configureWithPendingCode(): Promise<void> {
    for (const [name, value] of Object.entries(ROUTES)) vi.stubEnv(name, value);
    stubIdentityRoute(defaultIdentityAnswers({ login: MFA_REQUIRED }));
    await signIn("ada@example.test", "Fictional-Pass-1");
  }

  it("returns to the first step when no code step is pending", async () => {
    for (const [name, value] of Object.entries(ROUTES)) vi.stubEnv(name, value);
    const error = await SignInMfaPage({ searchParams: Promise.resolve({}) }).catch(
      (thrown: unknown) => thrown,
    );
    expect(redirectTarget(error)).toBe("/sign-in");
  });

  it("lists the factor of the account and asks for the code", async () => {
    await configureWithPendingCode();
    const html = await htmlOf(() => SignInMfaPage({ searchParams: Promise.resolve({}) }));
    expect(html).toContain('data-testid="mfa-form"');
    expect(html).toContain('name="code"');
    expect(html).toContain("TOTP");
    expect(html).toContain("enabled");
    expect(html).not.toContain("fictional-one-time-token");
  });

  it("shows one message for a refused code", async () => {
    await configureWithPendingCode();
    const html = await htmlOf(() =>
      SignInMfaPage({ searchParams: Promise.resolve({ error: "rejected" }) }),
    );
    expect(html).toContain(MFA_MESSAGES.rejected);
  });
});

describe("scope page", () => {
  beforeEach(async () => {
    for (const [name, value] of Object.entries(ROUTES)) vi.stubEnv(name, value);
    stubIdentityRoute(defaultIdentityAnswers());
    await signIn("ada@example.test", "Fictional-Pass-1");
  });

  it("lists the tenants of the account, each with an Open button", async () => {
    const html = await htmlOf(() => ScopePage());
    expect(html).toContain("Tenant A");
    expect(html).toContain("Tenant B");
    expect(html.match(/<button[^>]*>Open<\/button>/g)).toHaveLength(2);
    expect(html).toContain('name="tenant" value="tenant-b"');
    expect(html).toContain("Signed in as Ada Admin");
    expect(html).not.toContain("fictional-access-token");
  });

  it("states that the account has no tenant to open", async () => {
    stubIdentityRoute(
      defaultIdentityAnswers({
        activeTenants: { data: { activeTenants: { items: [], total: 0, limit: 100, offset: 0 } } },
      }),
    );
    const html = await htmlOf(() => ScopePage());
    expect(html).toContain("No tenant to open");
    expect(html).not.toContain("<button");
  });

  it("shows not available when the identity service does not answer", async () => {
    stubIdentityRoute(() => OFFLINE);
    const html = await htmlOf(() => ScopePage());
    expect(html).toContain('data-availability-code="not-available"');
  });

  it("shows failed when the identity service refuses the tenant list", async () => {
    stubIdentityRoute(defaultIdentityAnswers({ activeTenants: { errors: [{ message: "no" }] } }));
    const html = await htmlOf(() => ScopePage());
    expect(html).toContain('data-availability-code="failed"');
  });

  it("sends a visitor without a session to sign in", async () => {
    cookieJar.clear();
    const error = await ScopePage().catch((thrown: unknown) => thrown);
    expect(redirectTarget(error)).toBe("/sign-in");
  });

  it("shows the pending panel while sign-in is not configured", async () => {
    vi.stubEnv("WMS_ENGINE_URL", undefined);
    cookieJar.clear();
    const html = await htmlOf(() => ScopePage());
    expect(html).toContain(SESSION_PENDING_REASON);
    expect(html).not.toContain('data-testid="sign-in-form"');
  });
});
