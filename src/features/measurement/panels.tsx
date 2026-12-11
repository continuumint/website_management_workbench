import type { AnalyticsConnectionRowView, MetricsSnapshotRowView, MetricsSnapshotsView } from "@/features/measurement/read";

/**
 * L4 — renderers for the W-06 preview measurement reads (analytics
 * connections, metrics snapshots). E-ANA-01 discipline lives in the row
 * views; this file just honors it: an incomplete snapshot shows its window
 * and data as not available (never a zero), missing sources render as the
 * recorded source names, and a credential ref renders as a reference label
 * only.
 */

export function AnalyticsConnectionsPanel({ view }: { view: { rows: ReadonlyArray<AnalyticsConnectionRowView>; returnedRows: number } }) {
  const caption = `${view.returnedRows} connection${view.returnedRows === 1 ? "" : "s"} returned by the authorized read.`;
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="measurement-connections"
    >
      <table className="text-body text-fg">
        <caption className="text-meta text-fg-muted">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Connection</th>
            <th scope="col">Source</th>
            <th scope="col">Property</th>
            <th scope="col">Credential</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {view.rows.map((row, index) => (
            <tr key={row.connectionUuid ?? `row-${String(index)}`}>
              <td>{row.connectionUuid ?? "not recorded"}</td>
              <td>{row.source ?? "not recorded"}</td>
              <td>{row.propertyRef ?? "not recorded"}</td>
              <td>
                {row.credentialReference.recorded
                  ? row.credentialReference.label
                  : "no credential reference recorded"}
              </td>
              <td>{row.status ?? "not recorded"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function MetricsSnapshotsPanel({ view }: { view: MetricsSnapshotsView }) {
  const caption = `${view.returnedRows} snapshot${view.returnedRows === 1 ? "" : "s"} returned by the authorized read.`;
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="measurement-snapshots"
    >
      <table className="text-body text-fg">
        <caption className="text-meta text-fg-muted">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Snapshot</th>
            <th scope="col">Source</th>
            <th scope="col">Window</th>
            <th scope="col">Timezone</th>
            <th scope="col">Complete</th>
            <th scope="col">Missing sources</th>
            <th scope="col">Data</th>
          </tr>
        </thead>
        <tbody>
          <SnapshotRows rows={view.rows} />
        </tbody>
      </table>
      </section>
  );
}

function SnapshotRows({ rows }: { rows: ReadonlyArray<MetricsSnapshotRowView> }) {
  return (
    <>
      {rows.map((row, index) => (
        <tr key={row.snapshotUuid ?? `row-${String(index)}`}>
          <td>{row.snapshotUuid ?? "not recorded"}</td>
          <td>{row.source ?? "not recorded"}</td>
          <td>{row.window.label ?? "not recorded"}</td>
          <td>{row.timezone ?? "not recorded"}</td>
          <td>{row.completenessLabel}</td>
          <td>
            {row.missingSources.recorded
              ? row.missingSources.values.join(", ")
              : "not reported"}
          </td>
          <td>
            {row.data.rendered
              ? `${row.data.raw ?? "not recorded"} — as-recorded snapshot data; not a certified aggregate`
              : "not available"}
          </td>
        </tr>
      ))}
    </>
  );
}
