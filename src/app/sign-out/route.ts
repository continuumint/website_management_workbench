import { NextResponse, type NextRequest } from "next/server";

import { signOut } from "@/server/session";

/**
 * Sign-out endpoint. POST (form submission) and GET (link click) clear the
 * session cookie and redirect back to /sign-in on the same origin.
 */
async function handler(request: NextRequest): Promise<NextResponse> {
  await signOut();
  return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
}

export { handler as GET, handler as POST };
