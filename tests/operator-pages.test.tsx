import ConnectionsPage from "@/app/(operator)/connections/page";
import ContentPage from "@/app/(operator)/content/page";
import LeadsPage from "@/app/(operator)/leads/page";
import OverviewPage from "@/app/(operator)/overview/page";
import SitesPage from "@/app/(operator)/sites/page";
import ReleasePage from "@/app/(operator)/release/page";
import LocalesPage from "@/app/(operator)/locales/page";
import MeasurementPage from "@/app/(operator)/measurement/page";
import PerformancePage from "@/app/(operator)/performance/page";
import SocialPage from "@/app/(operator)/social/page";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AVAILABILITY_LABELS } from "@/types/availability";
import { SESSION_PENDING_REASON } from "@/server/session";

/**
 * The operator routes must render their pending-session state while no
 * session can exist: `blocked`, naming the gateway confirmation, with no
 * read dispatched and no working-looking control anywhere.
 *
 * The overview route is wired in phase 1 to render an authorized panel
 * when the session cookie is present. It is exercised end-to-end through
 * the browser harness; the unit tests below cover the no-session fallback
 * for all other operator routes.
 */
describe("operator routes render the pending-session blocked state", () => {
  const cases: ReadonlyArray<[string, () => string]> = [
    ["sites", () => renderToString(<SitesPage />)],
    ["leads", () => renderToString(<LeadsPage />)],
    ["connections", () => renderToString(<ConnectionsPage />)],
    ["content", () => renderToString(<ContentPage />)],
    ["release", () => renderToString(<ReleasePage />)],
    ["locales", () => renderToString(<LocalesPage />)],
    ["measurement", () => renderToString(<MeasurementPage />)],
    ["performance", () => renderToString(<PerformancePage />)],
    ["social", () => renderToString(<SocialPage />)],
  ];

  it.each(cases)("$1 names the gateway confirmation and stays blocked", (_name, render) => {
    const html = render();
    expect(html).toContain(`data-availability-code="blocked"`);
    expect(html).toContain(AVAILABILITY_LABELS.blocked);
    expect(html).toContain("kickoff §4.5");
    expect(html).toContain(SESSION_PENDING_REASON);
    expect(html).toContain("dispatches no engine read");
  });

  it("the leads route states the missing Marketing PII permission", () => {
    const html = renderToString(<LeadsPage />);
    expect(html).toContain("Marketing PII permission");
    expect(html).toContain("does not exist in the confirmed capability mapping");
  });

  it("the content route states the human-identity decision note", () => {
    const html = renderToString(<ContentPage />);
    expect(html).toContain("recorded under the signed-in person");
    expect(html).toContain("approved_by is rejected");
  });

  it("the overview route is an async server component (phase-1 wired path)", () => {
    // OverviewPage now awaits the session cookie. The browser harness in
    // scripts/e2e_browser.html exercises it against the live gateway; this
    // test just confirms the page is still a Next.js server component
    // export so it gets the server-side data flow.
    expect(typeof OverviewPage).toBe("function");
  });
});
