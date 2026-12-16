"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type NavItem = { label: string; href: string };
type NavGroup = { label: string; items: ReadonlyArray<NavItem> };

const NAV_GROUPS = [
  {
    label: "Lead pilot",
    items: [
      { label: "Overview", href: "/overview" },
      { label: "Sites / assistant", href: "/sites" },
      { label: "Leads", href: "/leads" },
      { label: "Connections", href: "/connections" },
    ],
  },
  {
    label: "Publishing",
    items: [
      { label: "Content", href: "/content" },
      { label: "Locales", href: "/locales" },
      { label: "Release", href: "/release" },
    ],
  },
  {
    label: "Measurement",
    items: [
      { label: "Measurement", href: "/measurement" },
      { label: "Performance", href: "/performance" },
    ],
  },
  { label: "Social", items: [{ label: "Social", href: "/social" }] },
  { label: "Reference", items: [{ label: "Availability states", href: "/states" }] },
] as const satisfies ReadonlyArray<NavGroup>;

const NAV_LINK =
  "inline-block rounded-card border border-transparent px-control py-tight text-body hover:bg-accent-soft";
const NAV_LINK_CURRENT = "border-border bg-accent-soft font-medium text-accent";

function isCurrent(pathname: string | null, href: string): boolean {
  return pathname !== null && (pathname === href || pathname.startsWith(`${href}/`));
}

/**
 * L3 kit — the app shell every route renders inside: skip link first, header
 * with the product name and the honest session status, grouped main
 * navigation (rail from 64rem, compact and wrapping below) and the main
 * landmark the skip link targets. The session status is a plain fact: no
 * session exists, so the header says so and nothing reads a cookie.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <>
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-page focus:top-page focus:z-50 focus:rounded-card focus:border focus:border-border focus:bg-surface-raised focus:px-control focus:py-control focus:text-accent"
      >
        Skip to content
      </a>
      <div className="shell min-h-screen">
        <header className="flex flex-wrap items-baseline gap-x-control gap-y-tight border-b border-border bg-surface-raised px-page py-control">
          <p className="text-title font-semibold text-fg">Website Management Workbench</p>
          <p className="font-mono text-meta text-fg-muted">Not signed in</p>
          <Link
            href="/sign-in"
            aria-current={pathname === "/sign-in" ? "page" : undefined}
            className="ml-auto rounded-card px-control py-tight text-body text-accent underline decoration-dotted hover:bg-accent-soft"
          >
            Sign in
          </Link>
        </header>
        <nav
          aria-label="Main"
          className="border-b border-border bg-surface-raised px-page py-control lg:sticky lg:top-0 lg:self-start lg:border-b-0 lg:border-r lg:px-control lg:py-card"
        >
          <ul className="flex flex-col gap-tight lg:gap-0">
            {NAV_GROUPS.map((group) => {
              const groupId = `nav-group-${group.label.toLowerCase().replace(/\s+/g, "-")}`;
              return (
                <li
                  key={group.label}
                  className="flex flex-wrap items-baseline gap-x-control gap-y-tight lg:flex-col lg:items-stretch lg:gap-0"
                >
                  <p id={groupId} className="font-mono text-meta uppercase text-fg-muted">
                    {group.label}
                  </p>
                  <ul
                    aria-labelledby={groupId}
                    className="flex min-w-0 flex-wrap gap-x-control lg:flex-col lg:gap-tight"
                  >
                    {group.items.map((item) => {
                      const current = isCurrent(pathname, item.href);
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            aria-current={current ? "page" : undefined}
                            className={`${NAV_LINK} ${current ? NAV_LINK_CURRENT : "text-fg"}`}
                          >
                            {item.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
        </nav>
        <main id="content" tabIndex={-1} className="min-w-0 p-page">
          {children}
        </main>
      </div>
    </>
  );
}
