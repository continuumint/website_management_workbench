import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AppShell } from "@/components/kit/app-shell";
import { RecordTable } from "@/components/kit/record-table";
import { StatePill, type PillTone } from "@/components/kit/state-pill";

vi.mock("next/navigation", () => ({ usePathname: () => "/overview" }));

const FOCUSABLE = /<(?:a|button|input|select|textarea)\b[^>]*>/;

describe("AppShell landmarks", () => {
  const html = renderToString(
    <AppShell signedInAs={null} administrator={false}>
      <p>Page</p>
    </AppShell>,
  );

  it("puts the skip link first and targets the main landmark", () => {
    const skip = html.match(/<a\b[^>]*href="#content"[^>]*>/);
    expect(skip).not.toBeNull();
    const beforeSkip = html.slice(0, skip?.index ?? html.length);
    expect(beforeSkip).not.toMatch(FOCUSABLE);
    expect(html).toMatch(/<main\b[^>]*id="content"/);
  });

  it("names the landmarks and marks only the current page", () => {
    expect(html).toContain("<header");
    expect(html).toContain('<nav aria-label="Main"');
    expect(html).toContain("Not signed in");
    const current = html.match(/<a\b[^>]*aria-current="page"[^>]*>/);
    expect(current).not.toBeNull();
    expect(current?.[0]).toContain('href="/overview"');
    expect(html.match(/<a\b[^>]*href="\/leads"[^>]*>/)?.[0]).not.toContain("aria-current");
    expect(html).toContain('href="/scope"');
    expect(html).toContain("Page");
  });

  it("names the signed-in administrator and offers sign-out, or sign-in when no session exists", () => {
    const signedIn = renderToString(
      <AppShell signedInAs="Ada Admin" administrator={false}>
        <p>Page</p>
      </AppShell>,
    );
    expect(signedIn).toContain("Signed in as Ada Admin");
    expect(signedIn).toContain('action="/sign-out"');
    expect(signedIn).not.toContain('href="/sign-in"');
    expect(html).toContain('href="/sign-in"');
    expect(html).not.toContain('action="/sign-out"');
  });

  it("shows the administration group only for an administrator", () => {
    const administrator = renderToString(
      <AppShell signedInAs="Ada Admin" administrator={true}>
        <p>Page</p>
      </AppShell>,
    );
    expect(administrator).toContain('id="nav-group-administration"');
    for (const href of ["/admin/tenants", "/admin/accounts", "/admin/members", "/admin/platform-admins"]) {
      expect(administrator).toContain(`href="${href}"`);
      expect(html).not.toContain(`href="${href}"`);
    }
    expect(html).not.toContain("Administration");
  });
});

describe("RecordTable", () => {
  const columns = [
    { key: "site", header: "Site" },
    { key: "state", header: "Receipt state" },
  ];
  const html = renderToString(
    <RecordTable
      caption="Lead handoffs"
      columns={columns}
      rows={[{ id: "lead-1", cells: { site: "Site A", state: null } }]}
    />,
  );

  it("names the table with a caption and scope=col headers", () => {
    expect(html).toContain("<caption");
    expect(html).toContain("Lead handoffs");
    expect(html.match(/<th\b[^>]*scope="col"[^>]*>/g)).toHaveLength(columns.length);
  });

  it("makes the overflow region focusable and labelled", () => {
    expect(html).toMatch(/<div\b[^>]*aria-label="Lead handoffs"[^>]*tabindex="0"/);
  });

  it("renders a missing cell value as not recorded", () => {
    expect(html).toContain("Site A");
    expect(html).toContain("not recorded");
  });

  it("renders not recorded when there are no rows", () => {
    const empty = renderToString(<RecordTable caption="Leads" columns={columns} rows={[]} />);
    expect(empty).toContain("not recorded");
  });
});

describe("StatePill", () => {
  const tones: ReadonlyArray<PillTone> = ["muted", "warn", "danger", "success"];

  it.each(tones)("renders its text label with the %s tone", (tone) => {
    const html = renderToString(<StatePill label="pending reconciliation" tone={tone} />);
    expect(html).toContain("pending reconciliation");
  });

  it("renders not recorded instead of a blank label", () => {
    const html = renderToString(<StatePill label="  " tone="muted" />);
    expect(html).toContain("not recorded");
  });
});
