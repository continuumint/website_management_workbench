import { describe, expect, it } from "vitest";

import { EngineTransportPendingError } from "@/types/engine-transport";
import { LiveEngineReadTransport } from "@/server/live-engine-transport";
import { OFFLINE } from "./stubs/identity-route";
import { scriptedFetch } from "./stubs/fetch-route";

const ROUTE = "http://engine.test/wme-local/website_management_graphql";
const SESSION = { url: ROUTE, accessToken: "fictional-access-token", partId: "tenant-a" };

/** The transport over a scripted engine route; `calls` are what it sent. */
function routed(...answers: Array<Response | typeof OFFLINE>) {
  const route = scriptedFetch(...answers);
  return { calls: route.calls, transport: new LiveEngineReadTransport(SESSION, route.fetch) };
}

describe("LiveEngineReadTransport", () => {
  it("returns the data of a successful ping as its payload", async () => {
    const { transport } = routed(Response.json({ data: { ping: "pong" } }));
    await expect(transport.ping()).resolves.toEqual({ payload: { ping: "pong" }, error: null });
  });

  it("sends the document with the session's bearer token and the selected tenant as Part-Id", async () => {
    const { calls, transport } = routed(Response.json({ data: { siteReadiness: null } }));
    await transport.readSiteReadiness({ siteId: "site-1" });
    expect(calls).toHaveLength(1);
    const call = calls[0]!;
    expect(call.url).toBe(ROUTE);
    expect(call.headers.Authorization).toBe("Bearer fictional-access-token");
    expect(call.headers["Part-Id"]).toBe("tenant-a");
    expect(call.headers["content-type"]).toBe("application/json");
    expect(call.body.query).toMatch(/^query SiteReadinessQuery\(\$siteId: ID!\) \{\s*siteReadiness\(siteId: \$siteId\)/);
    expect(call.body.variables).toEqual({ siteId: "site-1" });
  });

  it("returns the field's data object as the payload of a read", async () => {
    const readiness = { siteId: "site-1", configVersionState: "active", openGates: [] };
    const { transport } = routed(Response.json({ data: { siteReadiness: readiness } }));
    const result = await transport.readSiteReadiness({ siteId: "site-1" });
    expect(result).toEqual({ payload: { siteReadiness: readiness }, error: null });
  });

  it("returns a payload-level engine error with its code instead of the payload", async () => {
    const { transport } = routed(
      Response.json({ data: { ping: { error: { code: "FORBIDDEN", message: "Fictional denial." } } } }),
    );
    await expect(transport.ping()).resolves.toEqual({
      payload: null,
      error: { code: "FORBIDDEN", message: "Fictional denial." },
    });
  });

  it("returns the null payload of a field that matched nothing", async () => {
    const { transport } = routed(Response.json({ data: { ping: null } }));
    await expect(transport.ping()).resolves.toEqual({ payload: null, error: null });
  });

  it("returns a top-level GraphQL error under the graphql code", async () => {
    const { transport } = routed(
      Response.json({ errors: [{ message: "siteReadiness requires siteId" }], data: { ping: null } }),
    );
    await expect(transport.ping()).resolves.toEqual({
      payload: null,
      error: { code: "graphql", message: "siteReadiness requires siteId" },
    });
  });

  it("throws an ordinary failure on a refused HTTP status", async () => {
    const { transport } = routed(
      Response.json({ detail: "Invalid token: Not enough segments" }, { status: 401 }),
    );
    const failure = await transport.ping().then(
      () => null,
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(Error);
    expect(failure).not.toBeInstanceOf(EngineTransportPendingError);
    expect((failure as Error).message).toContain("HTTP 401");
    expect((failure as Error).message).toContain("Invalid token: Not enough segments");
  });

  it("throws an ordinary failure when the connection drops", async () => {
    const { transport } = routed(OFFLINE);
    await expect(transport.ping()).rejects.toThrow("fetch failed");
  });

  it("throws an ordinary failure on a body that is not a GraphQL answer", async () => {
    const { transport } = routed(new Response("<html>gateway</html>", { status: 200 }));
    await expect(transport.ping()).rejects.toThrow("not JSON");
    const missing = routed(Response.json({ data: { site: null } }));
    await expect(missing.transport.ping()).rejects.toThrow("carries no ping data");
  });

  it("refuses to run without a selected tenant as its Part-Id", () => {
    expect(() => new LiveEngineReadTransport({ ...SESSION, partId: "" })).toThrow("Part-Id");
  });
});
