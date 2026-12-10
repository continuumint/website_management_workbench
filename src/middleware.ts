import { NextResponse } from "next/server";

/**
 * L5 — session gate for the console: DOCUMENTED BUT NOT IMPLEMENTED.
 *
 * No session cookie contract exists yet (see src/server/session.ts): the
 * sign-in operation and the session cookie model wait on the Phase 0 gateway
 * confirmations (kickoff §4.5 items 1-3), so there is no cookie to gate on
 * and this pass-through must not invent one. When the session design lands,
 * this middleware gains the reference gate shape: every console route except
 * /sign-in and static assets requires the session cookie; unauthenticated
 * visitors go to /sign-in with a sanitized same-origin `returnTo`
 * (src/lib/return-to.ts); API callers get 401 instead of an HTML redirect;
 * the cookie's value is never read here and never leaves the server.
 */
export function middleware(): NextResponse {
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
