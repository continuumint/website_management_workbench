import type { Metadata } from "next";

import { AppShell } from "@/components/kit/app-shell";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "Website Management Workbench",
  description: "Operator console for the website platform (scaffold, W-00).",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
