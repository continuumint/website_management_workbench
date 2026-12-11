import { LEAD_CONTACT_PII_NOTE, type LeadDetailView, type LeadInboxView } from "@/features/leads/read";

/**
 * L4 — renderers for the authorized lead inbox rows and the PII-free lead
 * detail (plan §5.2). Rows show site, source, submission time and the local
 * receipt state. The detail block carries NO contact data and states the
 * missing Marketing PII permission explicitly — permission denial is shown,
 * never a working-looking contact control.
 */
export function LeadInboxPanel({ view }: { view: LeadInboxView }) {
  const caption = `${view.returnedRows} lead${view.returnedRows === 1 ? "" : "s"} returned by the authorized read (count is data-derived, not a projection).`;
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="lead-inbox"
    >
      {view.openGateNames.length > 0 ? (
        <p className="text-body text-warn">
          {`Intake gates still open: ${view.openGateNames.join("; ")}. Inbox features stay blocked
          until they close.`}
        </p>
      ) : null}
      <table className="text-body text-fg">
        <caption className="text-meta text-fg-muted">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Site</th>
            <th scope="col">Source</th>
            <th scope="col">Submission time</th>
            <th scope="col">Receipt state</th>
          </tr>
        </thead>
        <tbody>
          {view.rows.map((row, index) => (
            <tr key={row.handoffUuid ?? `row-${String(index)}`}>
              <td>{row.siteUuid ?? "not recorded"}</td>
              <td>{row.sourceConnectionUuid ?? "not recorded"}</td>
              <td>{row.submittedAt ?? "not recorded"}</td>
              <td>{row.receipt.recoveryState ?? "not recorded"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function LeadDetailPanel({ view }: { view: LeadDetailView }) {
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="lead-detail"
    >
      <dl className="grid gap-control">
        <div>
          <dt className="text-meta font-semibold text-fg-muted">Handoff</dt>
          <dd className="text-body text-fg">
            {`${view.handoff?.handoffUuid ?? "not recorded"} · source ${view.handoff?.sourceConnectionUuid ?? "not recorded"} · receipt state ${view.handoff?.receipt.recoveryState ?? "not recorded"}`}
          </dd>
        </div>
        <div>
          <dt className="text-meta font-semibold text-fg-muted">Contact details</dt>
          <dd className="text-body text-fg">{`Not available. ${LEAD_CONTACT_PII_NOTE}`}</dd>
        </div>
      </dl>
    </section>
  );
}
