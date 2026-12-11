import {
  type ArtifactRowView,
  type ArtifactsView,
  type PolicyView,
} from "@/features/locales/read";

/**
 * L4 — renderers for the W-05 preview locales reads (translation policy,
 * generated artifacts). Read paths only: counts come from the engine's own
 * fields, locale lists render "not recorded" when the engine returned null,
 * and nothing here derives an aggregate the engine did not provide.
 */

export function PolicyPanel({ policy }: { policy: PolicyView }) {
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="locales-policy"
    >
      <table className="text-body text-fg">
        <caption className="text-meta text-fg-muted">
          Translation policy {policy.version ?? "not recorded"} for the scoped site.
        </caption>
        <tbody>
          <tr>
            <th scope="row">Policy</th>
            <td>{policy.policyUuid ?? "not recorded"}</td>
          </tr>
          <tr>
            <th scope="row">Status</th>
            <td>{policy.status ?? "not recorded"}</td>
          </tr>
          <tr>
            <th scope="row">Required locales</th>
            <td>
              {policy.requiredLocales.recorded
                ? policy.requiredLocales.values.join(", ")
                : "not recorded"}
            </td>
          </tr>
          <tr>
            <th scope="row">Required locale count</th>
            <td>{policy.requiredLocaleCount ?? "not recorded"}</td>
          </tr>
          <tr>
            <th scope="row">Optional locales</th>
            <td>
              {policy.optionalLocales.recorded
                ? policy.optionalLocales.values.join(", ")
                : "not recorded"}
            </td>
          </tr>
          <tr>
            <th scope="row">Optional locale count</th>
            <td>{policy.optionalLocaleCount ?? "not recorded"}</td>
          </tr>
          <tr>
            <th scope="row">Stale after</th>
            <td>{policy.staleAfterHours ?? "not recorded"}</td>
          </tr>
          <tr>
            <th scope="row">Superseded by</th>
            <td>{policy.supersededByUuid ?? "not superseded"}</td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}

export function ArtifactListPanel({ view }: { view: ArtifactsView }) {
  const caption = `${view.returnedRows} artifact${view.returnedRows === 1 ? "" : "s"} returned by the authorized read.`;
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="locales-artifacts"
    >
      <table className="text-body text-fg">
        <caption className="text-meta text-fg-muted">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Artifact</th>
            <th scope="col">Kind</th>
            <th scope="col">Locale</th>
            <th scope="col">Content hash</th>
            <th scope="col">Provenance</th>
          </tr>
        </thead>
        <tbody>
          <ArtifactRows rows={view.rows} />
        </tbody>
      </table>
    </section>
  );
}

function ArtifactRows({ rows }: { rows: ReadonlyArray<ArtifactRowView> }) {
  return (
    <>
      {rows.map((row, index) => (
        <tr key={row.artifactUuid ?? `row-${String(index)}`}>
          <td>{row.artifactUuid ?? "not recorded"}</td>
          <td>{row.kind ?? "not recorded"}</td>
          <td>{row.locale ?? "not recorded"}</td>
          <td>{row.contentHash ?? "not recorded"}</td>
          <td>{row.provenance.recorded ? row.provenance.label : "not recorded"}</td>
        </tr>
      ))}
    </>
  );
}
