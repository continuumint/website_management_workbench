import type { Metadata } from "next";
import Link from "next/link";

import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "Website Management Workbench",
  description: "Operator console for the website platform (scaffold, W-00).",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <header className="border-b border-border bg-surface-raised px-page py-control">
          <nav aria-label="Sections" className="flex gap-control text-body">
            <Link href="/sign-in" className="text-accent underline decoration-dotted">
              Sign in
            </Link>
            <Link href="/overview" className="text-accent underline decoration-dotted">
              Overview
            </Link>
            <Link href="/sites" className="text-accent underline decoration-dotted">
              Sites
            </Link>
            <Link href="/leads" className="text-accent underline decoration-dotted">
              Leads
            </Link>
            <Link href="/connections" className="text-accent underline decoration-dotted">
              Connections
            </Link>
            <Link href="/release" className="text-accent underline decoration-dotted">
              Release
            </Link>
            <Link href="/states" className="text-accent underline decoration-dotted">
              Availability states
            </Link>
            <Link href="/content" className="text-accent underline decoration-dotted">
              Content
            </Link>
            <Link href="/locales" className="text-accent underline decoration-dotted">
              Locales
            </Link>
            <Link href="/measurement" className="text-accent underline decoration-dotted">
              Measurement
            </Link>
            <Link href="/performance" className="text-accent underline decoration-dotted">
              Performance
            </Link>
            <Link href="/social" className="text-accent underline decoration-dotted">
              Social
            </Link>
          </nav>
        </header>
        <main className="p-page">{children}</main>
      </body>
    </html>
  );
}
