import type { Metadata } from "next";

import { AppShell } from "@/components/kit/app-shell";
import { getSession } from "@/server/session";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "Website Management Workbench",
  description: "Operator console for the website platform (scaffold, W-00).",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  return (
    <html lang="en">
      <body className="min-h-screen">
        <AppShell signedInAs={session.status === "signed-in" ? session.username : null}>
          {children}
        </AppShell>
      </body>
    </html>
  );
}
