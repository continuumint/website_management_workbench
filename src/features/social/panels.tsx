import {
  type SocialAccountsView,
  type SocialDraftsView,
  type SocialPublicationRowView,
  type SocialPublicationsView,
  type SocialVersionsView,
} from "@/features/social/read";

/**
 * L4 — renderers for the W-07 preview social reads (post drafts, frozen
 * versions, per-destination publications, account connections). Read
 * paths only. Per-destination publication rows stay independent: a posted
 * row never changes another destination's row. A pending-reconciliation
 * row renders its own explicit state with the engine's evidence verbatim
 * and offers no retry control; a failed row renders failed explicitly;
 * credential references render as reference labels, never as values to act
 * on.
 */

export function SocialPostDraftsPanel({ view }: { view: SocialDraftsView }) {
  const caption = `${view.returnedRows} draft${view.returnedRows === 1 ? "" : "s"} returned by the authorized read.`;
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="social-drafts"
    >
      <table className="text-body text-fg">
        <caption className="text-meta text-fg-muted">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Draft</th>
            <th scope="col">Platform</th>
            <th scope="col">Body</th>
            <th scope="col">Media refs</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {view.rows.map((row, index) => (
            <tr key={row.draftUuid ?? `row-${String(index)}`}>
              <td>{row.draftUuid ?? "not recorded"}</td>
              <td>{row.platformLabel}</td>
              <td>{row.body ?? "not recorded"}</td>
              <td>{row.mediaRefs.recorded ? row.mediaRefs.values.join(", ") : "not recorded"}</td>
              <td>{row.status ?? "not recorded"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function SocialPostVersionsPanel({ view }: { view: SocialVersionsView }) {
  const caption = `${view.returnedRows} frozen version${view.returnedRows === 1 ? "" : "s"} created from draft ${view.draftUuid}.`;
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="social-versions"
    >
      <table className="text-body text-fg">
        <caption className="text-meta text-fg-muted">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Version</th>
            <th scope="col">Created from draft</th>
            <th scope="col">Platform</th>
            <th scope="col">Post hash</th>
            <th scope="col">Media refs</th>
            <th scope="col">Created</th>
          </tr>
        </thead>
        <tbody>
          {view.rows.map((row, index) => (
            <tr key={row.versionUuid ?? `row-${String(index)}`}>
              <td>{row.versionUuid ?? "not recorded"}</td>
              <td>{row.draftUuid ?? "not recorded"}</td>
              <td>{row.platformLabel}</td>
              <td>{row.postHash ?? "not recorded"}</td>
              <td>{row.mediaRefs.recorded ? row.mediaRefs.values.join(", ") : "not recorded"}</td>
              <td>{row.createdAt ?? "not recorded"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function PublicationStateCell({ row }: { row: SocialPublicationRowView }) {
  if (row.state.kind === "posted") {
    return (
      <p data-posted="true" data-provider-ref={row.state.providerRef}>
        {`${row.stateLabel}; durable providerRef ${row.state.providerRef}`}
      </p>
    );
  }
  if (row.state.kind === "pending-reconciliation") {
    return (
      <div data-pending-reconciliation="true">
        <p className="text-body text-warn">{`${row.stateLabel} — ${row.state.reason}`}</p>
        {row.reconciliation.recorded ? (
          <p data-reconciliation-evidence="verbatim">{row.reconciliation.raw}</p>
        ) : null}
        {row.observationEvidence.recorded ? (
          <p data-observation-evidence="verbatim">{row.observationEvidence.raw}</p>
        ) : null}
      </div>
    );
  }
  if (row.state.kind === "unconfirmed") {
    return <p data-state="unconfirmed">{row.state.reason}</p>;
  }
  return <p data-state={row.state.kind}>{row.stateLabel}</p>;
}

export function SocialPublicationsPanel({
  view,
  authorizationNote,
}: {
  view: SocialPublicationsView;
  authorizationNote: string;
}) {
  const caption = `${view.returnedRows} publication${view.returnedRows === 1 ? "" : "s"} recorded for version ${view.versionUuid}, one row per destination with independent states.`;
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="social-publications"
    >
      <p className="text-body text-fg-muted">{authorizationNote}</p>
      <table className="text-body text-fg">
        <caption className="text-meta text-fg-muted">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Publication</th>
            <th scope="col">Destination</th>
            <th scope="col">Platform</th>
            <th scope="col">Post hash</th>
            <th scope="col">State</th>
            <th scope="col">Completed</th>
          </tr>
        </thead>
        <tbody>
          {view.rows.map((row, index) => (
            <tr
              key={row.publicationUuid ?? `row-${String(index)}`}
              data-publication-uuid={row.publicationUuid ?? undefined}
              data-publication-state={row.state.kind}
            >
              <td>{row.publicationUuid ?? "not recorded"}</td>
              <td>{row.destination ?? "not recorded"}</td>
              <td>{row.platformLabel}</td>
              <td>{row.postHash ?? "not recorded"}</td>
              <td>
                <PublicationStateCell row={row} />
              </td>
              <td>{row.completedAt ?? "not recorded"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function SocialAccountsPanel({ view }: { view: SocialAccountsView }) {
  const caption = `${view.returnedRows} account connection${view.returnedRows === 1 ? "" : "s"} returned by the authorized read.`;
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="social-accounts"
    >
      <table className="text-body text-fg">
        <caption className="text-meta text-fg-muted">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Account</th>
            <th scope="col">Platform</th>
            <th scope="col">Status</th>
            <th scope="col">Credential reference</th>
          </tr>
        </thead>
        <tbody>
          {view.rows.map((row, index) => (
            <tr key={row.connectionUuid ?? `row-${String(index)}`}>
              <td>{row.accountHandle ?? "not recorded"}</td>
              <td>{row.platformLabel}</td>
              <td>{row.status ?? "not recorded"}</td>
              <td data-credential-ref="label">{row.credentialRefLabel}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
