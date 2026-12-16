import {
  E_PII_01_REDACTION,
  LEAD_CONTACT_PII_NOTE,
  type LeadDetailView,
  type LeadHandoffDetailView,
  type LeadInboxView,
} from "@/features/leads/read";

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

/**
 * Renders the recorded receipt fields of one handoff verbatim (W-01 live
 * receipt). A `null` field reads "not recorded". Fields replaced by the
 * E-PII-01 marker are listed by name, and the contact-details line keeps
 * stating the missing Marketing PII permission.
 */
export function LeadHandoffDetailPanel({ view }: { view: LeadHandoffDetailView }) {
  const fields: ReadonlyArray<[string, string | number | null]> = [
    ["Handoff", view.receipt.handoffUuid],
    ["Site", view.receipt.siteUuid],
    ["Source connection", view.receipt.sourceConnectionUuid],
    ["Submission key", view.receipt.submissionKey],
    ["Confirmed payload HMAC", view.receipt.confirmedPayloadHmac],
    ["Consent policy version", view.receipt.consentPolicyVersion],
    ["Remote receipt reference", view.receipt.remoteReceiptReference],
    ["Recovery state", view.receipt.recoveryState],
    ["Revision", view.receipt.revision],
    ["Submitted at", view.receipt.submittedAt],
    ["Updated at", view.receipt.updatedAt],
  ];
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="lead-handoff-detail"
    >
      <dl className="grid gap-control">
        {fields.map(([label, value]) => (
          <div key={label}>
            <dt className="text-meta font-semibold text-fg-muted">{label}</dt>
            <dd className="text-body text-fg">{value === null ? "not recorded" : String(value)}</dd>
          </div>
        ))}
      </dl>
      {view.redactedFields.length > 0 ? (
        <p className="text-body text-warn" data-testid="lead-handoff-redactions">
          {`Contact PII redacted (E-PII-01): ${view.redactedFields.map((field) => `${field} ${E_PII_01_REDACTION}`).join("; ")}.`}
        </p>
      ) : null}
      <p className="text-body text-fg">{`Contact details: not available. ${LEAD_CONTACT_PII_NOTE}`}</p>
    </section>
  );
}
