import type { ReactNode } from "react";

import { AvailabilityNotice } from "@/components/kit/availability-state";
import { Panel } from "@/components/kit/panel";
import { RecordTable, type RecordColumn, type RecordRow } from "@/components/kit/record-table";
import { ScreenHeader } from "@/components/kit/screen-header";
import { StatePill } from "@/components/kit/state-pill";

import { LEAD_CONTACT_PII_NOTE, readLeadInbox, type LeadInboxView } from "@/features/leads/read";
import { requireScreenKind } from "@/server/capability-guards";
import { getSession } from "@/server/session";
import { AVAILABILITY_LABELS } from "@/types/availability";

import { engineReadScreen, SiteReadinessPanel } from "../engine-read-screen";

/**
 * L5 — lead inbox screen (plan §5.2). Rows come live from leadHandoffList of
 * the Marketing Engine for the session's site: site, source connection,
 * submission time and receipt state. Contact details stay gated behind the
 * Marketing PII permission, which the confirmed capability mapping does not
 * define, so no contact control is offered in any state of this screen.
 */

const MONO = "font-mono text-meta";

const COLUMNS: ReadonlyArray<RecordColumn> = [
  { key: "handoff", header: "Handoff" },
  { key: "site", header: "Site" },
  { key: "source", header: "Source connection" },
  { key: "submitted", header: "Submitted" },
  { key: "state", header: "Receipt state" },
  { key: "receipt", header: "Receipt" },
  { key: "consent", header: "Consent policy" },
];

function mono(value: string | null): ReactNode {
  return value === null ? null : <span className={MONO}>{value}</span>;
}

function inboxRows(rows: ReadonlyArray<LeadInboxView["rows"][number]>): RecordRow[] {
  return rows.map((row, index) => ({
    id: row.handoffUuid ?? `row-${String(index)}`,
    cells: {
      handoff: mono(row.handoffUuid),
      site: mono(row.siteUuid),
      source: mono(row.sourceConnectionUuid),
      submitted: row.submittedAt,
      state: row.receipt.recoveryState,
      receipt: row.receipt.receiptRecorded
        ? mono(row.receipt.remoteReceiptReference)
        : "not recorded",
      consent: mono(row.consent.consentPolicyVersion),
    },
  }));
}

function LeadInbox({ view }: { view: LeadInboxView }) {
  return (
    <>
      <Panel
        title="Lead inbox"
        eyebrow="Marketing Engine"
        meta={`${String(view.returnedRows)} returned`}
        className="mt-card"
      >
        <RecordTable
          caption="Lead handoffs of this site as the engine recorded them"
          columns={COLUMNS}
          rows={inboxRows(view.rows)}
        />
      </Panel>
      <SiteReadinessPanel readiness={view.readiness} className="mt-card" />
    </>
  );
}

export default async function LeadsPage() {
  const session = await getSession();
  const screen = await requireScreenKind(session);
  if (screen.kind === "denied" || screen.kind === "unavailable") {
    return (
      <AvailabilityNotice
        code={screen.kind === "denied" ? "permission-denied" : "not-available"}
        detail={screen.reason}
      />
    );
  }
  return (
    <>
      <ScreenHeader
        eyebrow="Lead pilot"
        title="Leads"
        purpose="The authorized inbox lists site, source connection, submission time and receipt state of each lead handoff from the Marketing Engine, per lead, for the session's site."
      />
      {await engineReadScreen({
        screen: "leads",
        session,
        read: (input) => readLeadInbox(input),
        render: (view) => <LeadInbox view={view} />,
      })}
      <Panel
        title="Contact details"
        meta={<StatePill label={AVAILABILITY_LABELS["permission-denied"]} tone="danger" />}
        className="mt-card max-w-prose"
      >
        <p className="text-body text-fg">{LEAD_CONTACT_PII_NOTE}</p>
      </Panel>
    </>
  );
}
