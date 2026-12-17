import { NextResponse, type NextRequest } from "next/server";

import { signOut } from "@/server/session";

export async function POST(request: NextRequest): Promise<NextResponse> {
  await signOut();
  return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
}
