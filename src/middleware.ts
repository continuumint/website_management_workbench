import { NextResponse, type NextRequest } from "next/server";

import { resumablePath } from "@/lib/return-to";
import { SESSION_COOKIE } from "@/lib/session-cookie";

const PUBLIC_PATHS: Record<string, true> = {
  "/sign-in": true,
  "/sign-in/mfa": true,
  "/sign-out": true,
  "/states": true,
};

/**
 * Gate for the console. A page request without the session cookie goes to
 * sign-in with a same-origin return path; anything that is not a page request
 * gets 401. Only the cookie's presence is checked here: its value is sealed
 * with a Node-only key, so it is opened in the server session module instead.
 * Every request that passes carries its path to the server components as
 * `x-pathname`, which the console layout reads to tell administration routes
 * from operator routes.
 */
export function middleware(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  const page = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  const forwarded = new Headers(request.headers);
  forwarded.set("x-pathname", pathname);

  if (PUBLIC_PATHS[page] === true || pathname.startsWith("/_next") || pathname.includes(".")) {
    return NextResponse.next({ request: { headers: forwarded } });
  }
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next({ request: { headers: forwarded } });
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new NextResponse(null, { status: 401 });
  }

  const returnTo = resumablePath(pathname + search);
  const signIn = new URL("/sign-in", request.url);
  if (returnTo !== null) signIn.searchParams.set("returnTo", returnTo);
  return NextResponse.redirect(signIn);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
