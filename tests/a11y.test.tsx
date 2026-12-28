import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AppShell } from "@/components/kit/app-shell";
import { RecordTable } from "@/components/kit/record-table";
import { StatePill } from "@/components/kit/state-pill";

vi.mock("next/navigation", () => ({ usePathname: () => "/leads" }));

function elements(html: string, tag: string): string[] {
  const re = new RegExp(`<${tag}\\b[\\s\\S]*?<\\/${tag}>|<${tag}\\b[^>]*\\/?>`, "g");
  return (html.match(re) || []).filter(Boolean);
}

describe("AppShell WCAG 2.2 AA evidence (LEAD-10)", () => {
  const html = renderToString(
    <AppShell signedInAs="admin@example.test" administrator={false}>
      <p>Page</p>
    </AppShell>,
  );

  it("every link element exposes a name (text content, aria-label, or aria-labelledby)", () => {
    const unnamed = elements(html, "a").filter((node) => {
      const stripped = node.replace(/<[^>]+>/g, "").trim();
      return (
        stripped === "" &&
        !/aria-label="[^"]+"/.test(node) &&
        !/aria-labelledby="[^"]+"/.test(node)
      );
    });
    expect(unnamed, `unnamed links: ${unnamed.join("\n")}`).toEqual([]);
  });

  it("the navigation exposes a landmark", () => {
    expect(html).toMatch(/<nav\b[^>]*aria-label="Main"/);
  });

  it("the current page link carries aria-current=page", () => {
    expect(html).toMatch(/<a\b[^>]*aria-current="page"[^>]*>/);
  });
});

describe("RecordTable WCAG 2.2 AA evidence (LEAD-10)", () => {
  const columns = [
    { header: "Handoff", key: "handoff" },
    { header: "Site", key: "site" },
  ];
  const html = renderToString(
    <RecordTable
      caption="Lead handoffs"
      label="Lead handoffs"
      columns={columns}
      rows={[{ id: "hand-1", cells: { handoff: "hand-1", site: "site-1" } }]}
      emptyMessage="none"
    />,
  );

  it("uses semantic table with caption and scope=col headers", () => {
    expect(html).toMatch(/<table\b[^>]*>/);
    expect(html).toMatch(/<caption[^>]*>Lead handoffs<\/caption>/);
    expect(html).toMatch(/<th\b[^>]*scope="col"[^>]*>Handoff<\/th>/);
  });

  it("exposes an aria-label and tabindex on the overflow region", () => {
    expect(html).toMatch(/<div\b[^>]*aria-label="Lead handoffs"[^>]*tabindex="0"/);
  });
});

describe("StatePill WCAG 2.2 AA evidence (LEAD-10)", () => {
  it("renders without throwing for each tone", () => {
    const tones = ["active", "blocked", "stale", "empty"] as const;
    for (const tone of tones) {
      const html = renderToString(<StatePill label={tone} tone={tone} />);
      expect(html.length).toBeGreaterThan(0);
    }
  });
});
