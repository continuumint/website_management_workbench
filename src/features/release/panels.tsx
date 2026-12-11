import {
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

export function ReleaseManifestListPanel({ view }: { view: ManifestListView }) {
  const caption = `${view.returnedRows} manifest${view.returnedRows === 1 ? "" : "s"} returned by the authorized read.`;
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="release-manifests"
    >
      <table className="text-body text-fg">
        <caption className="text-meta text-fg-muted">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Manifest</th>
            <th scope="col">Title</th>
            <th scope="col">Status</th>
            <th scope="col">Items</th>
            <th scope="col">Manifest hash</th>
          </tr>
        </thead>
        <tbody>
          {view.rows.map((row, index) => (
            <tr key={row.manifestUuid ?? `row-${String(index)}`}>
              <td>{row.manifestUuid ?? "not recorded"}</td>
              <td>{row.title ?? "not recorded"}</td>
              <td>{row.status ?? "not recorded"}</td>
              <td>{row.itemCount ?? "not recorded"}</td>
              <td>{row.manifestHash ?? "not recorded"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function ReleaseItemListPanel({ view }: { view: ReleaseManifestDetailView }) {
  const caption = `${view.items.returnedRows} item${view.items.returnedRows === 1 ? "" : "s"} in the frozen lineage of manifest ${view.manifest.manifestUuid ?? "not recorded"}.`;
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="release-item-lineage"
    >
      <p className="text-body text-fg-muted">{view.authorizationNote}</p>
      <table className="text-body text-fg">
        <caption className="text-meta text-fg-muted">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Type</th>
            <th scope="col">Subject</th>
            <th scope="col">Subject hash</th>
            <th scope="col">Exact version</th>
          </tr>
        </thead>
        <tbody>
          <ItemListRows rows={view.items.rows} />
        </tbody>
      </table>
    </section>
  );
}

function ItemListRows({ rows }: { rows: ReadonlyArray<ReleaseItemRowView> }) {
  return (
    <>
      {rows.map((row, index) => (
        <tr key={row.itemUuid ?? `row-${String(index)}`}>
          <td>{row.itemIndex ?? "not recorded"}</td>
          <td>{row.itemType ?? "not recorded"}</td>
          <td>{row.subjectUuid ?? "not recorded"}</td>
          <td>{row.subjectHash ?? "not recorded"}</td>
          <td>{row.exactVersion ?? "not recorded"}</td>
        </tr>
      ))}
    </>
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
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="release-deploy-runs"
    >
      <p className="text-body text-fg-muted">{authorizationNote}</p>
      <table className="text-body text-fg">
        <caption className="text-meta text-fg-muted">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Deploy run</th>
            <th scope="col">State</th>
            <th scope="col">Fence token</th>
            <th scope="col">Lease expires</th>
            <th scope="col">Completed</th>
          </tr>
        </thead>
        <tbody>
          {view.deployRuns.rows.map((row, index) => (
            <tr key={row.deployRunUuid ?? `row-${String(index)}`}>
              <td>{row.deployRunUuid ?? "not recorded"}</td>
              <td>
                {row.state.kind === "pending-reconciliation" ? (
                  <p className="text-body text-warn" data-pending-reconciliation="true">
                    {`${row.stateLabel} — ${row.state.reason}`}
                  </p>
                ) : (
                  row.stateLabel
                )}
              </td>
              <td>{row.fence.recorded ? row.fence.label : "not recorded"}</td>
              <td>{row.leaseExpiresAt ?? "not recorded"}</td>
              <td>{row.completedAt ?? "not recorded"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
