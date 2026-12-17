import { renderToString } from "react-dom/server";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cookieJar, redirectTarget, requestHeaders } from "./stubs/next-server";
import { defaultIdentityAnswers, OFFLINE, platformCaller, stubIdentityRoute } from "./stubs/identity-route";
import AccountsAdminPage from "@/app/(operator)/admin/accounts/page";
import MembersAdminPage from "@/app/(operator)/admin/members/page";
import PlatformAdminsPage from "@/app/(operator)/admin/platform-admins/page";
import TenantsAdminPage from "@/app/(operator)/admin/tenants/page";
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

/** The three lead-pilot screens whose engine reads are wired live (tests/operator-live-screens.test.tsx covers their reads). */
const LIVE_PAGES: ReadonlyArray<readonly [string, () => Promise<ReactElement>]> = [
  ["sites", () => SitesPage()],
  ["leads", () => LeadsPage()],
  ["connections", () => ConnectionsPage()],
];

/** The screens still on their pending placeholder, each with the engine domain it still lacks. */
const DEFERRED_PAGES: ReadonlyArray<readonly [string, () => Promise<ReactElement>, string]> = [
  ["content", () => ContentPage(), "content documents, their version lineage"],
  ["release", () => ReleasePage(), "frozen manifests, their item lineage"],
  ["locales", () => LocalesPage(), "translation policy"],
  ["measurement", () => MeasurementPage(), "analytics connections and metrics snapshots"],
  ["performance", () => PerformancePage(), "GEO observations, content insights"],
  ["social", () => SocialPage(), "post drafts, their frozen versions"],
];

const WITHHELD_PAGES: ReadonlyArray<readonly [string, () => Promise<ReactElement>]> = [
  ...DEFERRED_PAGES.map(([name, render]) => [name, render] as const),
  ["overview", () => OverviewPage()],
];

/**
 * The console routes withhold their reads while sign-in is not configured
 * and send no request; no page shows a token. The network is the scripted
 * fictional identity route; nothing is live.
 */
const CONSOLE_PAGES: ReadonlyArray<readonly [string, () => Promise<ReactElement>]> = [
  ...LIVE_PAGES,
  ...WITHHELD_PAGES,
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
    expect(calls).toHaveLength(0);
  });

  it.each(WITHHELD_PAGES)("%s states that it dispatches no engine read", async (_name, render) => {
    vi.stubEnv("WMS_IDENTITY_URL", undefined);
    vi.stubEnv("WMS_ENGINE_URL", undefined);
    const html = await htmlOf(render);
    expect(html).toContain("dispatches no engine read");
  });
});

describe("console routes with a signed-in session", () => {
  beforeEach(async () => {
    for (const [name, value] of Object.entries(ROUTES)) vi.stubEnv(name, value);
    stubIdentityRoute(defaultIdentityAnswers());
    await signIn("ada@example.test", "Fictional-Pass-1");
  });

  it.each(DEFERRED_PAGES)(
    "%s stays blocked, names the engine domain it still lacks and shows no token",
    async (_name, render, domain) => {
      const html = await htmlOf(render);
      expect(html).toContain('data-availability-code="blocked"');
      expect(html).toContain(domain);
      expect(html).not.toContain(ENGINE_READS_DISCONNECTED_REASON);
      expect(html).not.toContain("fictional-access-token");
      expect(html).not.toContain("fictional-refresh-token");
      expect(html).not.toContain("ada@example.test");
    },
  );

  it("the overview names its unwired reads", async () => {
    const html = await htmlOf(() => OverviewPage());
    expect(html).toContain('data-availability-code="blocked"');
    expect(html).toContain(ENGINE_READS_DISCONNECTED_REASON);
  });

  it.each(LIVE_PAGES)(
    "%s stays blocked without a chosen tenant, names the missing tenant and sends no request",
    async (_name, render) => {
      const calls = stubIdentityRoute(defaultIdentityAnswers());
      const html = await htmlOf(render);
      expect(html).toContain('data-availability-code="blocked"');
      expect(html).toContain("no selected tenant");
      expect(html).not.toContain("fictional-access-token");
      expect(calls).toHaveLength(0);
    },
  );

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

  it("the console layout lets the administration routes through before a tenant is chosen", async () => {
    requestHeaders.set("x-pathname", "/admin/tenants");
    expect(await ConsoleLayout({ children: "page" })).toBe("page");
    requestHeaders.set("x-pathname", "/leads");
    const error = await ConsoleLayout({ children: null }).catch((thrown: unknown) => thrown);
    expect(redirectTarget(error)).toBe("/scope");
  });

  it("the scope page points an account without a tenant at the tenants screen", async () => {
    stubIdentityRoute(
      defaultIdentityAnswers({ activeTenants: { data: { activeTenants: { items: [], total: 0, limit: 100, offset: 0 } } } }),
    );
    const html = await htmlOf(() => ScopePage());
    expect(html).toContain('href="/admin/tenants"');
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

const PLATFORM_PAGES: ReadonlyArray<[string, () => Promise<ReactElement>]> = [
  ["tenants", () => TenantsAdminPage({ searchParams: Promise.resolve({}) })],
  ["platform admins", () => PlatformAdminsPage({ searchParams: Promise.resolve({}) })],
];
const ADMIN_PAGES: ReadonlyArray<[string, () => Promise<ReactElement>]> = [
  ...PLATFORM_PAGES,
  ["accounts", () => AccountsAdminPage({ searchParams: Promise.resolve({}) })],
  ["members", () => MembersAdminPage({ searchParams: Promise.resolve({}) })],
];

describe("administration routes", () => {
  async function configure(): Promise<void> {
    for (const [name, value] of Object.entries(ROUTES)) vi.stubEnv(name, value);
  }

  it.each(PLATFORM_PAGES)("%s denies a tenant admin of the platform screens with permission-denied", async (name, render) => {
    await configure();
    stubIdentityRoute(defaultIdentityAnswers());
    await signIn("ada@example.test", "Fictional-Pass-1");
    await selectTenant("tenant-b");
    const html = await htmlOf(render);
    expect(html).toContain('data-availability-code="permission-denied"');
    expect(html).not.toContain("<form");
    expect(html).not.toContain("fictional-access-token");
  });

  it("shows a tenant admin the accounts and members of the selected tenant only", async () => {
    await configure();
    stubIdentityRoute(defaultIdentityAnswers());
    await signIn("ada@example.test", "Fictional-Pass-1");
    await selectTenant("tenant-b");
    const accounts = await htmlOf(() => AccountsAdminPage({ searchParams: Promise.resolve({}) }));
    expect(accounts).toContain("Members of tenant tenant-b");
    expect(accounts).toContain("Ada Admin");
    expect(accounts).not.toContain('name="tenantId"');
    const members = await htmlOf(() => MembersAdminPage({ searchParams: Promise.resolve({}) }));
    expect(members).toContain("Members of tenant tenant-b");
    expect(members).toContain("Joined");
    expect(members).toContain("Ada Admin");
    expect(members).toContain(">Suspend<");
    expect(members).not.toContain('data-availability-code="permission-denied"');
  });

  it("shows a platform admin every administration screen with its rows", async () => {
    await configure();
    const calls = stubIdentityRoute(defaultIdentityAnswers({ me: platformCaller() }));
    await signIn("ada@example.test", "Fictional-Pass-1");
    const tenants = await htmlOf(() => TenantsAdminPage({ searchParams: Promise.resolve({}) }));
    expect(tenants).toContain("Tenant A");
    expect(tenants).toContain("wme-hmac/&lt;partition id&gt;");
    expect(tenants).toContain('name="name"');
    const accounts = await htmlOf(() => AccountsAdminPage({ searchParams: Promise.resolve({}) }));
    expect(accounts).toContain("Accounts");
    expect(accounts).toContain('name="tenantId"');
    expect(accounts.match(/>Enable<|>Disable<|>Unlock<|>Reset password<|>Delete<\/button>/g)).toHaveLength(5);
    expect(accounts).toContain('name="confirm"');
    const members = await htmlOf(() => MembersAdminPage({ searchParams: Promise.resolve({}) }));
    expect(members).toContain("No tenant selected");
    const admins = await htmlOf(() => PlatformAdminsPage({ searchParams: Promise.resolve({}) }));
    expect(admins).toContain("Your own account: the platform role stays.");
    expect(admins).not.toContain(">Revoke platform role<");
    expect(admins).toContain('name="userId"');
    for (const html of [tenants, accounts, members, admins]) {
      expect(html).not.toContain("fictional-access-token");
      expect(html).not.toContain('data-availability-code="permission-denied"');
    }
    expect(calls.some((call) => call.query.includes("{ roles("))).toBe(true);
    expect(calls.some((call) => call.variables.filter !== undefined)).toBe(true);
  });

  it("shows an account that is no administrator permission-denied on every administration screen", async () => {
    await configure();
    stubIdentityRoute(
      defaultIdentityAnswers({ tenantMembers: { errors: [{ message: "not a member of this tenant" }] } }),
    );
    await signIn("ada@example.test", "Fictional-Pass-1");
    await selectTenant("tenant-b");
    for (const [, render] of ADMIN_PAGES) {
      const html = await htmlOf(render);
      expect(html).toContain('data-availability-code="permission-denied"');
      expect(html).not.toContain("<form");
    }
  });

  it("shows the result of a submitted form beside that form, and never a password", async () => {
    await configure();
    stubIdentityRoute(defaultIdentityAnswers());
    await signIn("ada@example.test", "Fictional-Pass-1");
    await selectTenant("tenant-b");
    const html = await htmlOf(() =>
      AccountsAdminPage({
        searchParams: Promise.resolve({
          result: "failed",
          message: "Identity says no.",
          form: "reset",
          target: "account-1",
        }),
      }),
    );
    expect(html).toContain("Identity says no.");
    expect(html.match(/role="alert"/g)).toHaveLength(1);
    expect(html).not.toContain("Fictional-Pass");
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
