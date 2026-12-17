import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getSession } from "@/server/session";

/**
 * Every console page renders behind this guard: a session is required, and a
 * tenant must be chosen before any page but the tenant choice itself. The
 * administration routes pass without a tenant: a platform administrator
 * registers the first tenants before any tenant can be chosen.
 */
export default async function ConsoleLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (session.status === "missing" || session.status === "expired") redirect("/sign-in");
  const path = (await headers()).get("x-pathname") ?? "";
  const administration = path === "/admin" || path.startsWith("/admin/");
  if (session.status === "signed-in" && session.tenant === null && !administration) redirect("/scope");
  return children;
}
