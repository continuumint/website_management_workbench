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
 */
describe("operator routes render the pending-session blocked state", () => {
  const cases: ReadonlyArray<[string, () => string]> = [
    ["overview", () => renderToString(<OverviewPage />)],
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
  it("the performance route states the human-only decision note", () => {
    const html = renderToString(<PerformancePage />);
    expect(html).toContain("accepted only by the signed-in person via the decision flow");
    expect(html).toContain("approved_by is rejected");
    expect(html).toContain("creates no version and no release");
  });

  it("the social route states the human-decision authorization note", () => {
    const html = renderToString(<SocialPage />);
    expect(html).toContain("signed-in person");
    expect(html).toContain("bound to the exact version post hash");
  });
});
