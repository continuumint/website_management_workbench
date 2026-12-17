import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { getSession } from "@/server/session";

/** Every console page renders behind this guard: a session is required, and a tenant must be chosen before any page but the tenant choice itself. */
export default async function ConsoleLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (session.status === "missing" || session.status === "expired") redirect("/sign-in");
  if (session.status === "signed-in" && session.tenant === null) redirect("/scope");
  return children;
}
