import "server-only";

import { PLATFORM_ADMIN_ROLE } from "@/server/admin";
import { activeTenants, type IdentityFailure, me } from "@/server/identity";
import { NO_SESSION_REASON, type Session, signedInCall } from "@/server/session";

/**
 * L2, server-only — the route-side capability guard of each operator screen
 * (W-08). It runs before the screen reads anything and decides from the
 * session and the identity service's answers alone. Nothing from the browser
 * takes part in the decision.
 *
 * The kinds of work of plan §2 collapse to three here, because the identity
 * service knows only a platform role and a tenant membership. `platform-admin`
 * holds the platform role code and `tenant-admin` is any active member of the
 * chosen tenant. `signed-in-no-membership` holds neither and is never
 * permitted.
 */
export type ScreenKind = "platform-admin" | "tenant-admin" | "signed-in-no-membership";

/**
 * What an operator screen may show its caller.
 *
 * `permitted` names the kind of work the caller was found to hold. `denied`
 * and `unavailable` carry the notice the screen shows instead of its content.
 * `withheld` means there is nothing to judge: the visitor is not signed in or
 * has chosen no tenant, so the screen shows its own blocked state, which names
 * what is missing.
 */
export type ScreenKindResult =
  | { kind: "permitted"; screenKind: "platform-admin" | "tenant-admin"; subject: string }
  | { kind: "denied"; reason: string }
  | { kind: "unavailable"; reason: string }
  | { kind: "withheld" };

/**
 * The denial names no other tenant. A refusal from the identity service and a
 * membership read without a row both read as this one sentence, so the screen
 * never tells an account which tenants it could see instead.
 */
export const SCREEN_DENIED_REASON =
  "This account is signed in but holds no role or membership for the current tenant, so the operator screen is not available.";

const WITHHELD: ScreenKindResult = { kind: "withheld" };
const DENIED: ScreenKindResult = { kind: "denied", reason: SCREEN_DENIED_REASON };

/**
 * A refused answer is a denial. An identity service that did not answer leaves
 * the right unknown and is never read as a denial.
 */
function settled(failure: IdentityFailure, query: "me" | "activeTenants"): ScreenKindResult {
  if (failure === "rejected") return DENIED;
  return {
    kind: "unavailable",
    reason: `The identity service did not answer the ${query} query, so the right of this account for this screen is unknown.`,
  };
}

/**
 * Decides whether the signed-in person may open an operator screen. The
 * platform role code in the `me` answer permits outright. Otherwise the
 * membership read of the chosen tenant must answer with a row: the identity
 * service admits that tenant only to its active members, so a caller without
 * a membership there is refused or gets no row. The access token stays on the
 * server and is never rendered.
 */
export async function requireScreenKind(session: Session): Promise<ScreenKindResult> {
  if (session.status !== "signed-in" || session.tenant === null) return WITHHELD;
  const call = await signedInCall();
  if (call === null) return { kind: "denied", reason: NO_SESSION_REASON };
  try {
    const caller = await me(call.accessToken, call.tenant);
    if (!caller.ok) return settled(caller.failure, "me");
    if (caller.value.roles.includes(PLATFORM_ADMIN_ROLE)) {
      return { kind: "permitted", screenKind: "platform-admin", subject: session.subject };
    }
    const tenants = await activeTenants(call.accessToken, call.tenant, { limit: 1 });
    if (!tenants.ok) return settled(tenants.failure, "activeTenants");
    if (tenants.value.items.length === 0) return DENIED;
    return { kind: "permitted", screenKind: "tenant-admin", subject: session.subject };
  } catch (error) {
    // Only a misconfigured identity route throws here, before any request is
    // sent. The screen's scope resolution reports the same condition, so the
    // guard does too.
    return {
      kind: "unavailable",
      reason:
        error instanceof Error && error.message !== ""
          ? error.message
          : "The right of this account for this screen could not be read.",
    };
  }
}
