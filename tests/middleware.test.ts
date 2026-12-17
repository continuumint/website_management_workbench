import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { middleware } from "@/middleware";
import { SESSION_COOKIE } from "@/lib/session-cookie";

const ORIGIN = "http://console.test";

function request(path: string, init: { method?: string; cookie?: boolean } = {}): NextRequest {
  const req = new NextRequest(`${ORIGIN}${path}`, { method: init.method ?? "GET" });
  if (init.cookie) req.cookies.set(SESSION_COOKIE, "any-value");
  return req;
}

describe("console gate", () => {
  it("sends a visitor without the cookie from a console page to sign in with the return path", () => {
    const response = middleware(request("/leads?site=1"));
    expect(response.status).toBe(307);
    const location = new URL(response.headers.get("location") ?? "", ORIGIN);
    expect(location.origin).toBe(ORIGIN);
    expect(location.pathname).toBe("/sign-in");
    expect(location.searchParams.get("returnTo")).toBe("/leads?site=1");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("drops a return path that is not a same-origin path", () => {
    const response = middleware(request("//evil/leads"));
    const location = new URL(response.headers.get("location") ?? "", ORIGIN);
    expect(location.pathname).toBe("/sign-in");
    expect(location.search).toBe("");
  });

  it("passes a public page through whatever its query asks", () => {
    const response = middleware(request("/sign-in/mfa?returnTo=/leads"));
    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });

  it.each(["/scope", "/", "/overview", "/states-deep/link"])("gates %s", (path) => {
    const response = middleware(request(path));
    expect(response.status).toBe(307);
  });

  it("lets a request with the cookie through without reading its value", () => {
    const response = middleware(request("/leads", { cookie: true }));
    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("hands the request path to the server render as a request header, not a response header", () => {
    const response = middleware(request("/admin/tenants", { cookie: true }));
    expect(response.headers.get("x-pathname")).toBeNull();
    expect(response.headers.get("x-middleware-override-headers")).toContain("x-pathname");
  });

  it("answers 401, not a redirect, to a non-page request without the cookie", () => {
    const response = middleware(request("/overview", { method: "POST" }));
    expect(response.status).toBe(401);
    expect(response.headers.get("location")).toBeNull();
    expect(middleware(request("/overview", { method: "POST", cookie: true })).status).toBe(200);
  });

  it.each([
    "/sign-in",
    "/sign-in/mfa",
    "/sign-out",
    "/states",
    "/states/",
    "/_next/static/chunk.js",
    "/favicon.ico",
    "/robots.txt",
  ])("leaves %s open without a cookie", (path) => {
    const response = middleware(request(path, { method: path === "/sign-out" ? "POST" : "GET" }));
    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });
});
