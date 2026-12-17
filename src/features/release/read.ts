import "server-only";

/**
 * L4, release feature — server-side reads over the sealed data seam (W-04
 * preview, contract v0.4). Read paths only: manifests, item lineage and
 * deploy runs behind releaseManifest(List), releaseItemsByManifest and
 * deployRunsByManifest. No screen here dispatches a mutation; the phase-4
 * authorize surface (the v0.3 decision flow under the signed-in person)
 * hangs off these reads later, and the release screen states that as prose.
 */

import type { AuthorizedScope } from "@/types/gateway";
import type { EngineReadTransport } from "@/types/engine-transport";
import type { DeployRun, ReleaseItem, ReleaseManifest } from "@/gql/documents";
import { readEngineOperation } from "@/server/engine-read";
import type { FeatureRead } from "@/lib/read-outcome";
import { combineAvailabilities, engineOutcomeAvailability } from "@/lib/read-outcome";

/**
 * The release-authorization rule the engine proves at beginDeployRun: an
 * approve decision on the exact manifest hash is required and a caller
 * supplied `approved_by` is rejected. Rendered as an explicit note in the
 * release screen, never a working control.
 */
export const RELEASE_DECISION_NOTE =
  "The decision flow authorizes releases under the signed-in person; approved_by is rejected by the engine.";

/**
 * A frozen manifest is immutable, but freeze is not authorization: the
 * deploy gate is a recorded human decision on the exact manifest hash,
 * which no read of the release surface exposes. Rendered as the manifest's
 * honest state so a frozen-but-unauthorized manifest never shows deployable.
 */
export const MANIFEST_AUTHORIZATION_NOTE =
  "Frozen is immutable, not approved: deploys wait on the decision flow's approve decision for this exact manifest hash (awaiting decision until then).";

export type ManifestRowView = {
  manifestUuid: string | null;
  siteUuid: string | null;
  targetUuid: string | null;
  title: string | null;
  status: string | null;
  manifestHash: string | null;
  itemCount: number | null;
  frozenBy: string | null;
  frozenAt: string | null;
};

export type ManifestListView = {
  rows: ReadonlyArray<ManifestRowView>;
  /** Row count derived from the successful read, never an invented total. */
  returnedRows: number;
};

function manifestViewFor(row: ReleaseManifest): ManifestRowView {
  return {
    manifestUuid: row.manifestUuid,
    siteUuid: row.siteUuid,
    targetUuid: row.targetUuid,
    title: row.title,
    status: row.status,
    manifestHash: row.manifestHash,
    itemCount: row.itemCount,
    frozenBy: row.frozenBy,
    frozenAt: row.frozenAt,
  };
}

export async function readReleaseManifestsView(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
  vars?: { status?: string; pageNumber?: number; limit?: number };
}): Promise<FeatureRead<ManifestListView>> {
  const listOutcome = await readEngineOperation(() =>
    input.transport.readReleaseManifestList({ ...(input.vars ?? {}) }),
  );

  if (listOutcome.status !== "content") {
    return {
      availability: engineOutcomeAvailability("release", listOutcome),
      data: null,
    };
  }

  const listRows = listOutcome.data.releaseManifestList?.releaseManifestList ?? null;
  if (listRows === null || listRows.length === 0) {
    return {
      availability: engineOutcomeAvailability("release", { status: "empty" }),
      data: null,
    };
  }

  const rows = listRows.map(manifestViewFor);
  return { availability: null, data: { rows, returnedRows: rows.length } };
}

/**
 * Deploy-run reconciliation states. The engine parks a run in
 * `pending_reconciliation` when the lease expired or the outcome was
 * unknown, because lease expiry alone does not prove the write failed.
 * The view keeps that state explicit and never derives `failed` from it.
 */
export type DeployRunState =
  | { kind: "running" }
  | { kind: "pending-reconciliation"; reason: string }
  | { kind: "completed" }
  | { kind: "failed" }
  | { kind: "unrecorded" };

const UNKNOWN_OUTCOME_REASON =
  "The run reported an unknown outcome; the engine parks it for reconciliation instead of declaring failure.";
const EXPIRED_LEASE_REASON =
  "The run's lease expired before a known outcome; the engine parks it for reconciliation instead of declaring failure.";

export function deployRunStateFor(row: DeployRun): DeployRunState {
  if (row.status === "pending_reconciliation") {
    return {
      kind: "pending-reconciliation",
      reason: row.outcome === "unknown" ? UNKNOWN_OUTCOME_REASON : EXPIRED_LEASE_REASON,
    };
  }
  if (row.outcome === "unknown") {
    return { kind: "pending-reconciliation", reason: UNKNOWN_OUTCOME_REASON };
  }
  if (row.status === "running") return { kind: "running" };
  if (row.status === "completed" || row.outcome === "completed") {
    return { kind: "completed" };
  }
  if (row.status === "failed" || row.outcome === "failed") return { kind: "failed" };
  return { kind: "unrecorded" };
}

export const DEPLOY_RUN_STATE_LABEL: Record<DeployRunState["kind"], string> = {
  running: "Running (deploy claim and lease held)",
  "pending-reconciliation": "Pending reconciliation (not failed)",
  completed: "Completed",
  failed: "Failed",
  unrecorded: "Not recorded",
};

/**
 * Fence state per deploy run as the read surface shows it: the fence token
 * plaintext ships once and only its SHA-256 is stored server-side, so a
 * resolved run row carries the hash while the plaintext is never displayed.
 */
export type FenceState = {
  recorded: boolean;
  label: string;
};

export function fenceStateFor(row: DeployRun): FenceState {
  if (row.fenceToken !== null) {
    return { recorded: true, label: "fence token plaintext present in this row" };
  }
  if (row.fenceTokenHash !== null) {
    return { recorded: true, label: "fence token hash recorded; the plaintext shipped once" };
  }
  return { recorded: false, label: "no fencing material recorded" };
}

export type ReleaseItemRowView = {
  itemUuid: string | null;
  itemIndex: number | null;
  itemType: string | null;
  subjectUuid: string | null;
  subjectHash: string | null;
  exactVersion: string | null;
};

export type DeployRunRowView = {
  deployRunUuid: string | null;
  status: string | null;
  outcome: string | null;
  state: DeployRunState;
  stateLabel: string;
  fence: FenceState;
  manifestHash: string | null;
  leaseExpiresAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  /** `null` means no evidence JSON was recorded, shown honestly. */
  evidence: string | null;
};

export type ReleaseManifestDetailView = {
  manifest: ManifestRowView;
  authorizationNote: string;
  items: { rows: ReadonlyArray<ReleaseItemRowView>; returnedRows: number };
  deployRuns: { rows: ReadonlyArray<DeployRunRowView>; returnedRows: number };
};

function itemViewFor(row: ReleaseItem): ReleaseItemRowView {
  return {
    itemUuid: row.itemUuid,
    itemIndex: row.itemIndex,
    itemType: row.itemType,
    subjectUuid: row.subjectUuid,
    subjectHash: row.subjectHash,
    exactVersion: row.exactVersion,
  };
}

function deployRunViewFor(row: DeployRun): DeployRunRowView {
  const state = deployRunStateFor(row);
  return {
    deployRunUuid: row.deployRunUuid,
    status: row.status,
    outcome: row.outcome,
    state,
    stateLabel: DEPLOY_RUN_STATE_LABEL[state.kind],
    fence: fenceStateFor(row),
    manifestHash: row.manifestHash,
    leaseExpiresAt: row.leaseExpiresAt,
    startedAt: row.startedAt,
    completedAt: row.completedAt,
    evidence: row.evidence,
  };
}

export async function readReleaseManifestDetail(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
  manifestUuid: string;
}): Promise<FeatureRead<ReleaseManifestDetailView>> {
  const manifestOutcome = await readEngineOperation(() =>
    input.transport.readReleaseManifest({ manifestUuid: input.manifestUuid }),
  );
  if (manifestOutcome.status !== "content") {
    return {
      availability: engineOutcomeAvailability("release", manifestOutcome),
      data: null,
    };
  }
  const manifestRow = manifestOutcome.data.releaseManifest;
  if (manifestRow === null) {
    return {
      availability: engineOutcomeAvailability("release", { status: "empty" }),
      data: null,
    };
  }

  const itemsOutcome = await readEngineOperation(() =>
    input.transport.readReleaseItemsByManifest({ manifestUuid: input.manifestUuid }),
  );
  const runsOutcome = await readEngineOperation(() =>
    input.transport.readDeployRunsByManifest({ manifestUuid: input.manifestUuid }),
  );

  const itemRows = itemsOutcome.status === "content"
    ? itemsOutcome.data.releaseItemsByManifest?.releaseItemList ?? []
    : [];
  const runRows = runsOutcome.status === "content"
    ? runsOutcome.data.deployRunsByManifest?.deployRunList ?? []
    : [];

  const companionAvailability = combineAvailabilities(
    [itemsOutcome, runsOutcome]
      .filter((outcome) => outcome.status !== "content" && outcome.status !== "empty")
      .map((outcome) => engineOutcomeAvailability("release", outcome)),
  );

  return {
    availability: companionAvailability,
    data: {
      manifest: manifestViewFor(manifestRow),
      authorizationNote: MANIFEST_AUTHORIZATION_NOTE,
      items: { rows: itemRows.map(itemViewFor), returnedRows: itemRows.length },
      deployRuns: { rows: runRows.map(deployRunViewFor), returnedRows: runRows.length },
    },
  };
}

export type ReleaseView = {
  manifests: ManifestListView;
  /**
   * `null` when no manifest is recorded for the site, so the detail panels
   * stay hidden and the screen reads as authorized-empty.
   */
  detail: ReleaseManifestDetailView | null;
};

/**
 * The release-screen view as the index page shows it: the manifest list, and
 * the items + deploy runs of the first manifest. A partition with one
 * frozen manifest renders both; an empty list renders the empty state
 * without a phantom detail.
 */
export async function readReleaseView(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
}): Promise<FeatureRead<ReleaseView>> {
  const listRead = await readReleaseManifestsView(input);
  if (listRead.data === null) {
    return { availability: listRead.availability, data: null };
  }
  const firstManifest = listRead.data.rows[0];
  if (firstManifest === undefined || firstManifest.manifestUuid === null) {
    return {
      availability: listRead.availability,
      data: { manifests: listRead.data, detail: null },
    };
  }
  const detailRead = await readReleaseManifestDetail({
    ...input,
    manifestUuid: firstManifest.manifestUuid,
  });
  return {
    availability: combineAvailabilities([listRead.availability, detailRead.availability]),
    data: {
      manifests: listRead.data,
      detail: detailRead.data,
    },
  };
}

