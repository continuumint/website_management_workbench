import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  GATEWAY_IDENTITY_PATH,
  SESSION_COOKIE_MODEL,
  SESSION_GATEWAY_UNSET_REASON,
  validateSession,
} from "@/server/gateway-session";

/**
 * W-00 session validation against the configurable gateway. Every case
 * mocks `fetch`; nothing leaves the process. The gateway wire below is
 * fictional and labeled so: the identity endpoint shape waits on the
 * owner (kickoff §4.5 items 1-4).
 */

const origin = "https://gateway.fictional.example";
const token = "opaque-session-fictional-0001";
const identity = {
  subject: "op-1",
  expiresAt: Date.now() + 3_600_000,
  memberScopes: [
    { partitionId: "part-a", tenantUuid: "tenant-a", siteUuids: ["site-1", "site-2"] },
  ],
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function stubFetch(response: Response | Error) {
  const fetchMock = vi.fn<typeof fetch>();
  if (response instanceof Error) {
    fetchMock.mockRejectedValue(response);
  } else {
    fetchMock.mockResolvedValue(response);
  }
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("validateSession with WMS_GATEWAY_URL unset", () => {
  it("stays pending and makes no request", async () => {
    const fetchMock = stubFetch(jsonResponse(200, identity));
    vi.stubEnv("WMS_GATEWAY_URL", undefined);
    const result = await validateSession(token);
    expect(result).toEqual({
      status: "pending-gateway-confirmation",
      reason: SESSION_GATEWAY_UNSET_REASON,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("treats an empty value as unset", async () => {
    const fetchMock = stubFetch(jsonResponse(200, identity));
    vi.stubEnv("WMS_GATEWAY_URL", "   ");
    const result = await validateSession(token);
    expect(result.status).toBe("pending-gateway-confirmation");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("validateSession with WMS_GATEWAY_URL set", () => {
  beforeEach(() => {
    vi.stubEnv("WMS_GATEWAY_URL", `${origin}/`);
  });

  it("makes one GET to the identity endpoint with the opaque token as Bearer", async () => {
    const fetchMock = stubFetch(jsonResponse(200, identity));
    const result = await validateSession(token);
    expect(result).toEqual({
      status: "valid",
      subject: "op-1",
      expiresAt: identity.expiresAt,
      memberScopes: identity.memberScopes,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe(`${origin}${GATEWAY_IDENTITY_PATH}`);
    expect(init?.method ?? "GET").toBe("GET");
    expect(init?.headers).toMatchObject({
      authorization: `Bearer ${token}`,
      accept: "application/json",
    });
    expect(init?.cache).toBe("no-store");
    expect(JSON.stringify(result)).not.toContain(token);
  });

  it("returns missing for a blank token without a request", async () => {
    const fetchMock = stubFetch(jsonResponse(200, identity));
    const result = await validateSession("");
    expect(result.status).toBe("missing");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns missing when the gateway does not recognize the token", async () => {
    stubFetch(jsonResponse(401, { error: "unknown session" }));
    const result = await validateSession(token);
    expect(result.status).toBe("missing");
    expect(result).toMatchObject({ reason: expect.stringContaining("does not recognize") });
  });

  it("returns expired when the gateway reports the session as expired", async () => {
    stubFetch(jsonResponse(401, { expired: true }));
    const result = await validateSession(token);
    expect(result).toEqual({
      status: "expired",
      subject: null,
      reason: "The gateway reports this session as expired.",
    });
  });

  it("returns expired when the recorded expiry has passed, keeping the subject", async () => {
    stubFetch(
      jsonResponse(200, { ...identity, expiresAt: Date.now() - 1_000 }),
    );
    const result = await validateSession(token);
    expect(result.status).toBe("expired");
    expect(result).toMatchObject({ subject: "op-1" });
  });

  it("returns unscoped when the subject has no partition membership", async () => {
    stubFetch(jsonResponse(200, { ...identity, memberScopes: [] }));
    const result = await validateSession(token);
    expect(result).toEqual({
      status: "unscoped",
      subject: "op-1",
      reason: expect.stringContaining("op-1"),
    });
  });

  it("returns csrf-failed when the gateway refuses the session binding", async () => {
    stubFetch(jsonResponse(403, { error: "csrf" }));
    const result = await validateSession(token);
    expect(result).toEqual({
      status: "csrf-failed",
      reason: expect.stringContaining("HTTP 403"),
    });
  });

  it("returns transport-down when the fetch rejects, never leaking the token", async () => {
    stubFetch(new Error("connection refused"));
    const result = await validateSession(token);
    expect(result).toEqual({
      status: "transport-down",
      reason: "The gateway identity read did not complete: connection refused",
    });
    expect(JSON.stringify(result)).not.toContain(token);
  });

  it("returns transport-down for an unexpected status", async () => {
    stubFetch(jsonResponse(503, { error: "unavailable" }));
    const result = await validateSession(token);
    expect(result.status).toBe("transport-down");
    expect(result).toMatchObject({ reason: expect.stringContaining("503") });
  });

  it("returns transport-down for a body that is not a session identity", async () => {
    stubFetch(jsonResponse(200, { subject: "op-1" }));
    const result = await validateSession(token);
    expect(result.status).toBe("transport-down");
    expect(result).toMatchObject({ reason: expect.stringContaining("not a session identity") });
  });

  it("returns transport-down for a non-JSON body", async () => {
    stubFetch(new Response("<html>sign-in</html>", { status: 200 }));
    const result = await validateSession(token);
    expect(result.status).toBe("transport-down");
  });

  it("refuses an origin that is not http(s)", async () => {
    vi.stubEnv("WMS_GATEWAY_URL", "file:///gateway");
    await expect(validateSession(token)).rejects.toThrow("WMS_GATEWAY_URL");
  });
});

describe("session cookie model", () => {
  it("records httpOnly, secure, SameSite=Lax and the operator-origin path, applied nowhere", () => {
    expect(SESSION_COOKIE_MODEL).toEqual({
      name: "wb_session",
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
    });
    expect("domain" in SESSION_COOKIE_MODEL).toBe(false);
  });
});
