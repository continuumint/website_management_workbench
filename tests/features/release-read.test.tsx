import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  FICTIONAL_DEPLOY_RUNS,
  FICTIONAL_RELEASE_ITEMS,
  FICTIONAL_RELEASE_MANIFEST,
  FixtureEngineTransport,
  ThrowingEngineTransport,
} from "../fixtures/engine-transport.fixture";
import {
  MANIFEST_AUTHORIZATION_NOTE,
  RELEASE_DECISION_NOTE,
  deployRunStateFor,
  readReleaseManifestDetail,
  readReleaseManifestsView,
} from "@/features/release/read";
import {
  DeployRunsPanel,
  ReleaseItemListPanel,
  ReleaseManifestListPanel,
} from "@/features/release/panels";
import { screenAvailability } from "@/lib/availability-mapping";
import type { AuthorizedScope } from "@/types/gateway";

const scope: AuthorizedScope = {
  status: "authorized",
  partitionId: "part-a",
  tenantUuid: "tenant-a",
  siteUuid: "site-fictional-0001",
  capabilities: [],
};

describe("readReleaseManifestsView", () => {
  it("renders frozen manifests with title, status and manifest hash", async () => {
    const result = await readReleaseManifestsView({
      scope,
      transport: new FixtureEngineTransport({ releaseManifests: [FICTIONAL_RELEASE_MANIFEST] }),
    });
    expect(result.availability).toBeNull();
    expect(result.data?.returnedRows).toBe(1);
    expect(result.data?.rows[0]).toMatchObject({
      manifestUuid: "manifest-fictional-0001",
      status: "frozen",
      manifestHash: "sha256-fictional-manifest-0001",
      itemCount: 2,
    });
  });

  it("maps zero manifests after a successful authorized read to empty, never zero", async () => {
    const result = await readReleaseManifestsView({
      scope,
      transport: new FixtureEngineTransport({ releaseManifests: [] }),
    });
    expect(result.availability?.code).toBe("empty");
    expect(result.data).toBeNull();
  });

  it("maps a transport failure to not-available, never to a count", async () => {
    const result = await readReleaseManifestsView({
      scope,
      transport: new ThrowingEngineTransport(),
    });
    expect(result.availability?.code).toBe("not-available");
    expect(result.data).toBeNull();
  });

  it("maps FORBIDDEN to permission-denied, distinct from failed", async () => {
    const result = await readReleaseManifestsView({
      scope,
      transport: new FixtureEngineTransport({
        releaseManifestsError: { code: "FORBIDDEN", message: "Fictional denial." },
      }),
    });
    expect(result.availability?.code).toBe("permission-denied");
  });
});

describe("readReleaseManifestDetail", () => {
  it("renders version and hash lineage per frozen item", async () => {
    const result = await readReleaseManifestDetail({
      scope,
      transport: new FixtureEngineTransport({
        releaseManifest: FICTIONAL_RELEASE_MANIFEST,
        releaseItems: FICTIONAL_RELEASE_ITEMS,
        deployRuns: FICTIONAL_DEPLOY_RUNS,
      }),
      manifestUuid: "manifest-fictional-0001",
    });
    expect(result.availability).toBeNull();
    expect(result.data?.items.returnedRows).toBe(2);
    expect(result.data?.items.rows[0]).toMatchObject({
      itemIndex: 0,
      itemType: "content_version",
      subjectUuid: "version-fictional-0001",
      subjectHash: "sha256-fictional-content-0001",
      exactVersion: "2",
    });
    expect(result.data?.deployRuns.returnedRows).toBe(3);
  });

  it("carries the authorization note: frozen is immutable, not deployable", async () => {
    const result = await readReleaseManifestDetail({
      scope,
      transport: new FixtureEngineTransport({
        releaseManifest: FICTIONAL_RELEASE_MANIFEST,
      }),
      manifestUuid: "manifest-fictional-0001",
    });
    expect(result.data?.authorizationNote).toBe(MANIFEST_AUTHORIZATION_NOTE);
    expect(MANIFEST_AUTHORIZATION_NOTE).toContain("not approved");
    expect(MANIFEST_AUTHORIZATION_NOTE).toContain("awaiting decision");
  });

  it("maps a missing manifest to empty and a failing manifest read to not-available", async () => {
    const empty = await readReleaseManifestDetail({
      scope,
      transport: new FixtureEngineTransport({}),
      manifestUuid: "manifest-fictional-0001",
    });
    expect(empty.availability?.code).toBe("empty");
    const failing = await readReleaseManifestDetail({
      scope,
      transport: new ThrowingEngineTransport(),
      manifestUuid: "manifest-fictional-0001",
    });
    expect(failing.availability?.code).toBe("not-available");
    expect(failing.data).toBeNull();
  });
});

describe("deploy run reconciliation states", () => {
  it("labels a pending_reconciliation run as pending, never failed", () => {
    const run = FICTIONAL_DEPLOY_RUNS.find(
      (entry) => entry.status === "pending_reconciliation",
    );
    expect(run).toBeDefined();
    const state = deployRunStateFor(run!);
    expect(state.kind).toBe("pending-reconciliation");
    if (state.kind !== "pending-reconciliation") return;
    expect(state.reason).toContain("instead of declaring failure");
  });

  it("labels an unknown outcome without a reconciled status as pending too", () => {
    const state = deployRunStateFor({
      ...FICTIONAL_DEPLOY_RUNS[0]!,
      status: null,
      outcome: "unknown",
    });
    expect(state.kind).toBe("pending-reconciliation");
  });

  it("keeps completed and failed distinct and running unlabelled as failed", () => {
    expect(deployRunStateFor(FICTIONAL_DEPLOY_RUNS[0]!).kind).toBe("completed");
    expect(
      deployRunStateFor({ ...FICTIONAL_DEPLOY_RUNS[0]!, status: "failed", outcome: "failed" }).kind,
    ).toBe("failed");
    expect(deployRunStateFor(FICTIONAL_DEPLOY_RUNS[1]!).kind).toBe("running");
  });

  it("renders the pending state in the deploy runs panel without a failed label", () => {
    const view = {
      manifest: {
        manifestUuid: "manifest-fictional-0001",
        siteUuid: "site-fictional-0001",
        targetUuid: "target-fictional-0001",
        title: "fictional winter release",
        status: "frozen",
        manifestHash: "sha256-fictional-manifest-0001",
        itemCount: 2,
        frozenBy: "operator-fictional",
        frozenAt: "2026-12-09T09:00:00Z",
      },
      authorizationNote: MANIFEST_AUTHORIZATION_NOTE,
      items: { rows: [], returnedRows: 0 },
      deployRuns: {
        rows: FICTIONAL_DEPLOY_RUNS.map((run) => {
          const state = deployRunStateFor(run);
          return {
            deployRunUuid: run.deployRunUuid,
            status: run.status,
            outcome: run.outcome,
            state,
            stateLabel:
              state.kind === "pending-reconciliation" ? "Pending reconciliation (not failed)" : "",
            fence: { recorded: run.fenceTokenHash !== null, label: "fence token hash recorded" },
            manifestHash: run.manifestHash,
            leaseExpiresAt: run.leaseExpiresAt,
            startedAt: run.startedAt,
            completedAt: run.completedAt,
            evidence: run.evidence,
          };
        }),
        returnedRows: FICTIONAL_DEPLOY_RUNS.length,
      },
    };
    const html = renderToString(<DeployRunsPanel view={view} authorizationNote={MANIFEST_AUTHORIZATION_NOTE} />);
    expect(html).toContain("Pending reconciliation (not failed)");
    expect(html).toContain("instead of declaring failure");
    expect(html).not.toContain(">Failed<");
  });

  it("renders the item lineage table with subject hashes and exact versions", () => {
    const detail = {
      manifest: {
        manifestUuid: "manifest-fictional-0001",
        siteUuid: "site-fictional-0001",
        targetUuid: "target-fictional-0001",
        title: "fictional winter release",
        status: "frozen",
        manifestHash: "sha256-fictional-manifest-0001",
        itemCount: 2,
        frozenBy: "operator-fictional",
        frozenAt: "2026-12-09T09:00:00Z",
      },
      authorizationNote: MANIFEST_AUTHORIZATION_NOTE,
      items: {
        rows: [
          {
            itemUuid: "release-item-fictional-0001",
            itemIndex: 0,
            itemType: "content_version",
            subjectUuid: "version-fictional-0001",
            subjectHash: "sha256-fictional-content-0001",
            exactVersion: "2",
          },
        ],
        returnedRows: 1,
      },
      deployRuns: { rows: [], returnedRows: 0 },
    };
    const html = renderToString(<ReleaseItemListPanel view={detail} />);
    expect(html).toContain("sha256-fictional-content-0001");
    expect(html).toContain("2");
  });
});

describe("release screen wiring", () => {
  it("carries the release decision note as prose, not a control", () => {
    expect(RELEASE_DECISION_NOTE).toContain("under the signed-in person");
    expect(RELEASE_DECISION_NOTE).toContain("approved_by is rejected");
  });

  it("maps the pending gateway confirmation to blocked on release", () => {
    const resolved = screenAvailability("release", { kind: "gateway-confirmation-pending" });
    expect(resolved?.code).toBe("blocked");
    expect(resolved?.detail).toContain("Phase-0 gateway confirmation");
  });
});

describe("ReleaseManifestListPanel", () => {
  it("renders the manifest caption derived from the read, not the total", () => {
    const html = renderToString(
      <ReleaseManifestListPanel
        view={{ rows: [], returnedRows: 0 }}
      />,
    );
    expect(html).toContain("0 manifests returned by the authorized read.");
  });
});
