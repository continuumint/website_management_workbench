import { describe, expect, it } from "vitest";

import {
  FICTIONAL_MARKETING_CONNECTIONS,
  FICTIONAL_SITE,
  FixtureEngineTransport,
  ThrowingEngineTransport,
} from "../fixtures/engine-transport.fixture";
import { readConnectionsView } from "@/features/connections/read";
import type { AuthorizedScope } from "@/types/gateway";

const scope: AuthorizedScope = {
  status: "authorized",
  partitionId: "part-a",
  tenantUuid: "tenant-a",
  siteUuid: FICTIONAL_SITE.siteUuid!,
  capabilities: [],
};

describe("readConnectionsView", () => {
  it("renders mappings with readiness evidence recorded presence", async () => {
    const result = await readConnectionsView({
      scope,
      transport: new FixtureEngineTransport({ connections: FICTIONAL_MARKETING_CONNECTIONS }),
    });
    expect(result.availability).toBeNull();
    expect(result.data?.rows).toHaveLength(1);
    const row = result.data?.rows[0];
    expect(row?.connectionUuid).toBe("connection-fictional-0001");
    expect(row?.mappedEndpoint).toBe("https://marketing.fictional.example/inbox");
    expect(row?.contractVersion).toBe("0.2.1");
    expect(row?.allowedOperations).toEqual({
      recorded: true,
      values: ["read-inbox", "receipt"],
    });
    expect(row?.readinessEvidence.recorded).toBe(true);
    expect(row?.readinessEvidence.raw).toContain("fictional verification evidence");
  });

  it("maps zero mappings after a successful authorized read to not-connected", async () => {
    const result = await readConnectionsView({
      scope,
      transport: new FixtureEngineTransport({ connections: [] }),
    });
    expect(result.availability?.code).toBe("not-connected");
    expect(result.availability?.detail).toContain("no Marketing mapping");
  });

  it("maps a transport failure to not-available, never to zero or empty", async () => {
    const result = await readConnectionsView({
      scope,
      transport: new ThrowingEngineTransport(),
    });
    expect(result.availability?.code).toBe("not-available");
    expect(result.data).toBeNull();
  });

  it("maps FORBIDDEN to permission-denied, distinct from a failed read", async () => {
    const result = await readConnectionsView({
      scope,
      transport: new FixtureEngineTransport({
        connectionsError: { code: "FORBIDDEN", message: "Fictional denial." },
      }),
    });
    expect(result.availability?.code).toBe("permission-denied");
  });
});
