import { DescriptionList } from "@/components/kit/description-list";
import { Panel } from "@/components/kit/panel";
import { RecordTable, type RecordColumn, type RecordRow } from "@/components/kit/record-table";
import { StatePill } from "@/components/kit/state-pill";
import {
  E_PII_01_REDACTION,
  LEAD_CONTACT_PII_NOTE,
  type LeadDetailView,
  type LeadHandoffDetailView,
  type LeadInboxView,
} from "@/features/leads/read";
import { AVAILABILITY_LABELS } from "@/types/availability";

/**
 * L4 — renderers for the authorized lead inbox rows and the PII-free lead
 * detail (plan §5.2). Rows show site, source, submission time and the local
 * receipt state. The detail block carries NO contact data and states the
 * missing Marketing PII permission explicitly — permission denial is shown,
 * never a working-looking contact control.
 */

const INBOX_COLUMNS: ReadonlyArray<RecordColumn> = [
  { key: "site", header: "Site" },
  { key: "source", header: "Source" },
  { key: "submittedAt", header: "Submission time" },
  { key: "receipt", header: "Receipt state" },
];

export function LeadInboxPanel({ view }: { view: LeadInboxView }) {
  const caption = `${view.returnedRows} lead${view.returnedRows === 1 ? "" : "s"} returned by the authorized read (count is data-derived, not a projection).`;
  const rows: ReadonlyArray<RecordRow> = view.rows.map((row, index) => ({
    id: row.handoffUuid ?? `row-${String(index)}`,
    cells: {
      site: row.siteUuid,
      source: row.sourceConnectionUuid,
      submittedAt: row.submittedAt,
      receipt: row.receipt.recoveryState,
    },
  }));
  const gatesOpen = view.openGateNames.length > 0;
  return (
    <div data-testid="lead-inbox">
      <Panel
        title="Lead inbox"
        meta={
          gatesOpen ? (
            <StatePill label={AVAILABILITY_LABELS.blocked} tone="warn" />
          ) : undefined
        }
      >
        {gatesOpen ? (
          <p className="mb-card max-w-prose text-body text-warn">
            {`Intake gates still open: ${view.openGateNames.join("; ")}. Inbox features stay blocked until they close.`}
          </p>
        ) : null}
        <RecordTable caption={caption} columns={INBOX_COLUMNS} rows={rows} />
      </Panel>
    </div>
  );
}

export function LeadDetailPanel({ view }: { view: LeadDetailView }) {
  return (
    <div data-testid="lead-detail">
      <Panel title="Lead detail">
        <DescriptionList
          items={[
            {
              term: "Handoff",
              detail: `${view.handoff?.handoffUuid ?? "not recorded"} · source ${view.handoff?.sourceConnectionUuid ?? "not recorded"} · receipt state ${view.handoff?.receipt.recoveryState ?? "not recorded"}`,
            },
            {
              term: "Contact details",
              detail: (
                <>
                  <StatePill
                    label={AVAILABILITY_LABELS["permission-denied"]}
                    tone="danger"
                    className="mr-control"
                  />
                  {`Not available. ${LEAD_CONTACT_PII_NOTE}`}
                </>
              ),
            },
          ]}
        />
      </Panel>
    </div>
  );
}

/**
 * Renders the recorded receipt fields of one handoff verbatim (W-01 live
 * receipt). A `null` field reads "not recorded". Fields replaced by the
 * E-PII-01 marker are listed by name, and the contact-details line keeps
 * stating the missing Marketing PII permission.
 */
export function LeadHandoffDetailPanel({ view }: { view: LeadHandoffDetailView }) {
  return (
    <div data-testid="lead-handoff-detail">
      <Panel title="Lead handoff receipt">
        <DescriptionList
          items={[
            { term: "Handoff", detail: view.receipt.handoffUuid },
            { term: "Site", detail: view.receipt.siteUuid },
            { term: "Source connection", detail: view.receipt.sourceConnectionUuid },
            { term: "Submission key", detail: view.receipt.submissionKey },
            { term: "Confirmed payload HMAC", detail: view.receipt.confirmedPayloadHmac },
            { term: "Consent policy version", detail: view.receipt.consentPolicyVersion },
            { term: "Remote receipt reference", detail: view.receipt.remoteReceiptReference },
            { term: "Recovery state", detail: view.receipt.recoveryState },
            { term: "Revision", detail: view.receipt.revision },
            { term: "Submitted at", detail: view.receipt.submittedAt },
            { term: "Updated at", detail: view.receipt.updatedAt },
          ]}
        />
        {view.redactedFields.length > 0 ? (
          <p className="mt-card max-w-prose text-body text-warn" data-testid="lead-handoff-redactions">
            {`Contact PII redacted (E-PII-01): ${view.redactedFields.map((field) => `${field} ${E_PII_01_REDACTION}`).join("; ")}.`}
          </p>
        ) : null}
        <p className="mt-card max-w-prose text-body text-fg">{`Contact details: not available. ${LEAD_CONTACT_PII_NOTE}`}</p>
      </Panel>
    </div>
  );
}
