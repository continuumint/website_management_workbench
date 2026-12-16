import { Panel } from "@/components/kit/panel";
import { RecordTable, type RecordColumn } from "@/components/kit/record-table";
import { StatePill, type PillTone } from "@/components/kit/state-pill";
import {
  type DeployRunState,
  type ManifestListView,
  type ReleaseItemRowView,
  type ReleaseManifestDetailView,
} from "@/features/release/read";

/**
 * L4 — renderers for the W-04 preview release reads (manifest list, item
 * lineage, deploy runs). Read paths only: the pending-reconciliation state
 * renders with its own explicit label and is never shown as failed, and a
 * frozen manifest renders the awaiting-decision state instead of implying
 * deployability.
 */

const MANIFEST_COLUMNS: ReadonlyArray<RecordColumn> = [
  { key: "manifest", header: "Manifest" },
  { key: "title", header: "Title" },
  { key: "status", header: "Status" },
  { key: "items", header: "Items" },
  { key: "hash", header: "Manifest hash" },
];

const ITEM_COLUMNS: ReadonlyArray<RecordColumn> = [
  { key: "index", header: "#" },
  { key: "type", header: "Type" },
  { key: "subject", header: "Subject" },
  { key: "hash", header: "Subject hash" },
  { key: "version", header: "Exact version" },
];

const DEPLOY_RUN_COLUMNS: ReadonlyArray<RecordColumn> = [
  { key: "run", header: "Deploy run" },
  { key: "state", header: "State" },
  { key: "fence", header: "Fence token" },
  { key: "lease", header: "Lease expires" },
  { key: "completed", header: "Completed" },
];

/* Tone per typed run state; the label text carries the state on its own. */
const STATE_TONE: Record<DeployRunState["kind"], PillTone> = {
  running: "muted",
  "pending-reconciliation": "warn",
  completed: "success",
  failed: "danger",
  unrecorded: "muted",
};

export function ReleaseManifestListPanel({ view }: { view: ManifestListView }) {
  const caption = `${view.returnedRows} manifest${view.returnedRows === 1 ? "" : "s"} returned by the authorized read.`;
  return (
    <div data-testid="release-manifests">
      <Panel title="Release manifests">
        <RecordTable
          caption={caption}
          columns={MANIFEST_COLUMNS}
          rows={view.rows.map((row, index) => ({
            id: row.manifestUuid ?? `row-${String(index)}`,
            cells: {
              manifest: row.manifestUuid,
              title: row.title,
              status: row.status,
              items: row.itemCount,
              hash: row.manifestHash,
            },
          }))}
        />
      </Panel>
    </div>
  );
}

export function ReleaseItemListPanel({ view }: { view: ReleaseManifestDetailView }) {
  const caption = `${view.items.returnedRows} item${view.items.returnedRows === 1 ? "" : "s"} in the frozen lineage of manifest ${view.manifest.manifestUuid ?? "not recorded"}.`;
  return (
    <div data-testid="release-item-lineage">
      <Panel title="Frozen item lineage">
        <p className="mb-card max-w-prose text-body text-fg-muted">{view.authorizationNote}</p>
        <RecordTable
          caption={caption}
          columns={ITEM_COLUMNS}
          rows={view.items.rows.map((row: ReleaseItemRowView, index: number) => ({
            id: row.itemUuid ?? `row-${String(index)}`,
            cells: {
              index: row.itemIndex,
              type: row.itemType,
              subject: row.subjectUuid,
              hash: row.subjectHash,
              version: row.exactVersion,
            },
          }))}
        />
      </Panel>
    </div>
  );
}

export function DeployRunsPanel({
  view,
  authorizationNote,
}: {
  view: ReleaseManifestDetailView;
  authorizationNote: string;
}) {
  const caption = `${view.deployRuns.returnedRows} deploy run${view.deployRuns.returnedRows === 1 ? "" : "s"} recorded for manifest ${view.manifest.manifestUuid ?? "not recorded"}.`;
  return (
    <div data-testid="release-deploy-runs">
      <Panel title="Deploy runs">
        <p className="mb-card max-w-prose text-body text-fg-muted">{authorizationNote}</p>
        <RecordTable
          caption={caption}
          columns={DEPLOY_RUN_COLUMNS}
          rows={view.deployRuns.rows.map((row, index) => ({
            id: row.deployRunUuid ?? `row-${String(index)}`,
            cells: {
              run: row.deployRunUuid,
              state: <DeployRunStateCell state={row.state} stateLabel={row.stateLabel} />,
              fence: row.fence.recorded ? row.fence.label : null,
              lease: row.leaseExpiresAt,
              completed: row.completedAt,
            },
          }))}
        />
      </Panel>
    </div>
  );
}

function DeployRunStateCell({
  state,
  stateLabel,
}: {
  state: DeployRunState;
  stateLabel: string;
}) {
  const pending = state.kind === "pending-reconciliation";
  return (
    <div className="flex flex-col gap-tight" data-pending-reconciliation={pending ? "true" : undefined}>
      <StatePill label={stateLabel} tone={STATE_TONE[state.kind]} />
      {pending ? <p className="max-w-prose text-body text-fg">{state.reason}</p> : null}
    </div>
  );
}
