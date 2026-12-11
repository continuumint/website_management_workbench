import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  FICTIONAL_ANALYTICS_CONNECTIONS,
  FICTIONAL_METRICS_SNAPSHOTS,
  FixtureEngineTransport,
  ThrowingEngineTransport,
} from "../fixtures/engine-transport.fixture";
import {
  connectionViewFor,
  readMeasurementView,
  snapshotViewFor,
} from "@/features/measurement/read";
import {
  AnalyticsConnectionsPanel,
  MetricsSnapshotsPanel,
} from "@/features/measurement/panels";
import type { AuthorizedScope } from "@/types/gateway";

const scope: AuthorizedScope = {
  status: "authorized",
  partitionId: "part-a",
  tenantUuid: "tenant-a",
  siteUuid: "site-fictional-0001",
  capabilities: [],
};

describe("readMeasurementView", () => {
  it("renders connections with a credential reference label only", async () => {
    const result = await readMeasurementView({
      scope,
      transport: new FixtureEngineTransport({
        analyticsConnections: FICTIONAL_ANALYTICS_CONNECTIONS,
        metricsSnapshots: FICTIONAL_METRICS_SNAPSHOTS,
      }),
    });
    expect(result.availability).toBeNull();
    expect(result.data?.connections?.rows[0]).toMatchObject({
      connectionUuid: "connection-fictional-0001",
      source: "ga4-fixture-source",
    });
    expect(result.data?.connections?.rows[0]?.credentialReference).toEqual({
      recorded: true,
      label: "credential reference credential-ref-fixture-0001",
    });
    expect(result.data?.snapshots?.returnedRows).toBe(2);
  });

  it("renders a connection with no credential ref as a missing reference, not a value", () => {
    const view = connectionViewFor(FICTIONAL_ANALYTICS_CONNECTIONS[1]!);
    expect(view.credentialReference).toEqual({ recorded: false, label: null });
  });

  it("maps a transport failure to not-available and an empty read to empty", async () => {
    const thrown = await readMeasurementView({
      scope,
      transport: new ThrowingEngineTransport(),
    });
    expect(thrown.availability?.code).toBe("not-available");
    expect(thrown.data).toBeNull();

    const empty = await readMeasurementView({ scope, transport: new FixtureEngineTransport({}) });
    expect(empty.availability?.code).toBe("empty");
  });
});

describe("E-ANA-01 metrics snapshot rendering", () => {
  const incomplete = snapshotViewFor(FICTIONAL_METRICS_SNAPSHOTS[0]!);
  const complete = snapshotViewFor(FICTIONAL_METRICS_SNAPSHOTS[1]!);

  it("surfaces complete=false and names the missing sources explicitly", () => {
    expect(incomplete.complete).toBe(false);
    expect(incomplete.completenessLabel).toBe("Incomplete");
    expect(incomplete.missingSources).toEqual({
      recorded: true,
      values: ["bing-fixture-source"],
    });
  });

  it("renders the incomplete snapshot's data as not available, never as zeros or aggregates", () => {
    expect(incomplete.window.recorded).toBe(false);
    expect(incomplete.window.label).toContain("not available");
    expect(incomplete.data.rendered).toBe(false);
    expect(incomplete.data.raw).toBeNull();
    const html = renderToString(<MetricsSnapshotsPanel view={{ rows: [incomplete], returnedRows: 1 }} />);
    expect(html).toContain("Incomplete");
    expect(html).toContain("bing-fixture-source");
    expect(html).toContain("not available");
    expect(html).not.toContain("fictional-fixture-12000");
    expect(html).not.toContain("2026-12-08T00:00:00Z");
  });

  it("renders a complete snapshot's data as labeled fictional fixture data, never certified", () => {
    expect(complete.complete).toBe(true);
    expect(complete.window.recorded).toBe(true);
    const html = renderToString(<MetricsSnapshotsPanel view={{ rows: [complete], returnedRows: 1 }} />);
    expect(html).toContain("fictional-fixture-9000");
    expect(html).toContain("not a certified aggregate");
    expect(html).toContain("2026-12-08T00:00:00Z — 2026-12-09T00:00:00Z (Europe/Berlin)");
  });

  it("shows the reference label for a recorded credential and none for an absent one", () => {
    const labeled = renderToString(
      <AnalyticsConnectionsPanel view={{ rows: [connectionViewFor(FICTIONAL_ANALYTICS_CONNECTIONS[0]!)], returnedRows: 1 }} />,
    );
    expect(labeled).toContain("credential reference");
    const unlabeled = renderToString(
      <AnalyticsConnectionsPanel view={{ rows: [connectionViewFor(FICTIONAL_ANALYTICS_CONNECTIONS[1]!)], returnedRows: 1 }} />,
    );
    expect(unlabeled).toContain("no credential reference recorded");
  });
});
