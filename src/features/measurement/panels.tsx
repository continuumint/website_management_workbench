import { Panel } from "@/components/kit/panel";
import { RecordTable, type RecordColumn, type RecordRow } from "@/components/kit/record-table";
import type {
  AnalyticsConnectionRowView,
  MetricsSnapshotRowView,
  MetricsSnapshotsView,
} from "@/features/measurement/read";

/**
 * L4 — renderers for the W-06 preview measurement reads (analytics
 * connections, metrics snapshots). E-ANA-01 discipline lives in the row
 * views; this file just honors it: an incomplete snapshot shows its window
 * and data as not available (never a zero), missing sources render as the
 * recorded source names, and a credential ref renders as a reference label
 * only. Each read is a titled panel over a record table; the table renders
 * a missing cell as not recorded.
 */

const CONNECTION_COLUMNS: ReadonlyArray<RecordColumn> = [
  { key: "connection", header: "Connection" },
  { key: "source", header: "Source" },
  { key: "property", header: "Property" },
  { key: "credential", header: "Credential" },
  { key: "status", header: "Status" },
];

const SNAPSHOT_COLUMNS: ReadonlyArray<RecordColumn> = [
  { key: "snapshot", header: "Snapshot" },
  { key: "source", header: "Source" },
  { key: "window", header: "Window" },
  { key: "timezone", header: "Timezone" },
  { key: "complete", header: "Complete" },
  { key: "missingSources", header: "Missing sources" },
  { key: "data", header: "Data" },
];

function connectionRow(row: AnalyticsConnectionRowView, index: number): RecordRow {
  return {
    id: row.connectionUuid ?? `row-${String(index)}`,
    cells: {
      connection: row.connectionUuid,
      source: row.source,
      property: row.propertyRef,
      credential: row.credentialReference.recorded
        ? row.credentialReference.label
        : "no credential reference recorded",
      status: row.status,
    },
  };
}

function snapshotRow(row: MetricsSnapshotRowView, index: number): RecordRow {
  return {
    id: row.snapshotUuid ?? `row-${String(index)}`,
    cells: {
      snapshot: row.snapshotUuid,
      source: row.source,
      window: row.window.label,
      timezone: row.timezone,
      complete: row.completenessLabel,
      missingSources: row.missingSources.recorded
        ? row.missingSources.values.join(", ")
        : "not reported",
      data: row.data.rendered
        ? `${row.data.raw ?? "not recorded"} — as-recorded snapshot data; not a certified aggregate`
        : "not available",
    },
  };
}

export function AnalyticsConnectionsPanel({
  view,
}: {
  view: { rows: ReadonlyArray<AnalyticsConnectionRowView>; returnedRows: number };
}) {
  const caption = `${view.returnedRows} connection${view.returnedRows === 1 ? "" : "s"} returned by the authorized read.`;
  return (
    <div data-testid="measurement-connections">
      <Panel title="Analytics connections">
        <RecordTable
          caption={caption}
          columns={CONNECTION_COLUMNS}
          rows={view.rows.map(connectionRow)}
        />
      </Panel>
    </div>
  );
}

export function MetricsSnapshotsPanel({ view }: { view: MetricsSnapshotsView }) {
  const caption = `${view.returnedRows} snapshot${view.returnedRows === 1 ? "" : "s"} returned by the authorized read.`;
  return (
    <div data-testid="measurement-snapshots">
      <Panel title="Metrics snapshots">
        <RecordTable
          caption={caption}
          columns={SNAPSHOT_COLUMNS}
          rows={view.rows.map(snapshotRow)}
        />
      </Panel>
    </div>
  );
}
