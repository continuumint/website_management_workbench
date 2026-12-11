import "server-only";

/**
 * L4, leads feature — server-side read of the authorized lead inbox and the
 * lead detail (plan §5.2; W-01).
 *
 * Rows come from leadHandoffList: site, source connection, submission time,
 * local receipt/operational state and the consent/policy version. The
 * contact-details detail is structurally PII-free: the Marketing PII
 * permission does not exist in the confirmed gateway capability mapping yet
 * (GW-C2, plan §5.2), so the detail view carries metadata only and always
 * reports `permission-denied` for contact details — never a
 * working-looking contact control. An open siteReadiness gate renders
 * `blocked` with the gate name; it is surfaced, never worked around.
 */

import type { AuthorizedScope } from "@/types/gateway";
import type { EngineReadTransport } from "@/types/engine-transport";
import type { LeadHandoff } from "@/gql/documents";
import { readEngineOperation } from "@/server/engine-read";
import type { FeatureRead } from "@/lib/read-outcome";
import {
  combineAvailabilities,
  engineOutcomeAvailability,
  gateOpenAvailability,
} from "@/lib/read-outcome";
import type { Availability } from "@/types/availability";
import type { SiteReadinessView } from "@/types/read-views";

/**
 * The Marketing PII permission gate (plan §5.2; §12 "no PII permission").
 * The capability mapping (GW-C2) does not define this permission yet, so
 * contact details are unavailable for every principal in this phase,
 * regardless of the capabilities the scope carries.
 */
export const LEAD_CONTACT_PII_NOTE =
  "Contact details require the Marketing PII permission. That permission does not exist in the confirmed gateway capability mapping (GW-C2 kickoff §4.5 item 2) yet, so contact details are unavailable and no contact control is offered.";

export type LeadInboxRowView = {
  handoffUuid: string | null;
  /** Source site of the handoff. */
  siteUuid: string | null;
  /** Source connection (the Marketing side of the handoff). */
  sourceConnectionUuid: string | null;
  /** Submission time as recorded by the engine. */
  submittedAt: string | null;
  updatedAt: string | null;
  receipt: {
    /** Operational/recovery state of the local receipt. */
    recoveryState: string | null;
    /** Receipt reference, shown as recorded presence only. */
    remoteReceiptReference: string | null;
    receiptRecorded: boolean;
  };
  consent: { consentPolicyVersion: string | null };
};

export type LeadInboxView = {
  rows: ReadonlyArray<LeadInboxRowView>;
  /** Row count derived from the successful read, never an invented total. */
  returnedRows: number;
  readiness: SiteReadinessView | null;
  /** Names of open readiness gates still blocking intake features. */
  openGateNames: readonly string[];
};

export type LeadDetailView = {
  handoff: LeadInboxRowView | null;
  /** Always `null`: contact PII never enters this view (plan §5.2). */
  contactDetails: null;
  contactPermission: { granted: false; note: string };
};

function rowViewFor(row: LeadHandoff): LeadInboxRowView {
  return {
    handoffUuid: row.handoffUuid,
    siteUuid: row.siteUuid,
    sourceConnectionUuid: row.marketingConnectionUuid,
    submittedAt: row.createdAt,
    updatedAt: row.updatedAt,
    receipt: {
      recoveryState: row.recoveryState,
      remoteReceiptReference: row.remoteReceiptReference,
      receiptRecorded: row.remoteReceiptReference !== null,
    },
    consent: { consentPolicyVersion: row.consentPolicyVersion },
  };
}

export async function readLeadInbox(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
  vars?: { recoveryState?: string; limit?: number };
}): Promise<FeatureRead<LeadInboxView>> {
  const listOutcome = await readEngineOperation(() =>
    input.transport.readLeadHandoffList({
      siteUuid: input.scope.siteUuid,
      ...(input.vars ?? {}),
    }),
  );

  let rows: ReadonlyArray<LeadInboxRowView> = [];
  let returnedRows = 0;
  let availability = engineOutcomeAvailability("leads", listOutcome);
  if (listOutcome.status === "content") {
  const listRows = listOutcome.data.leadHandoffList?.leadHandoffList ?? null;
    if (listRows === null || listRows.length === 0) {
      // A successful authorized read that returned no leads is the screen's
      // `empty` state; it is reachable only through this branch.
      availability = engineOutcomeAvailability("leads", { status: "empty" });
    } else {
      rows = listRows.map(rowViewFor);
      returnedRows = rows.length;
    }
  } else {
    return { availability, data: null };
  }

  const readinessOutcome = await readEngineOperation(() =>
    input.transport.readSiteReadiness({ siteId: input.scope.siteUuid }),
  );
  const readinessRow =
    readinessOutcome.status === "content" ? readinessOutcome.data.siteReadiness : null;
  const gateAvailability = readinessRow
    ? gateOpenAvailability("leads", readinessRow.openGates)
    : null;
  // A failed readiness read still surfaces its own state next to the rows;
  // a successful readiness read with no open gate stays out of the way.
  const readinessFailureAvailability =
    readinessOutcome.status === "unavailable" || readinessOutcome.status === "engine-error"
      ? engineOutcomeAvailability("leads", readinessOutcome)
      : null;

  const view: LeadInboxView = {
    rows,
    returnedRows,
    readiness: readinessRow
      ? {
          configVersionState: readinessRow.configVersionState,
          marketingConnectionState: readinessRow.marketingConnectionState,
          intakeCertified: readinessRow.intakeCertified,
          openGates: readinessRow.openGates,
          expiredSessions: readinessRow.expiredSessions,
          pendingReconciliations: readinessRow.pendingReconciliations,
          openMonitoringEvents: readinessRow.openMonitoringEvents,
          recentFailedAttempts: readinessRow.recentFailedAttempts,
        }
      : null,
    openGateNames: readinessRow?.openGates ?? [],
  };

  return {
    availability: combineAvailabilities([
      availability,
      gateAvailability,
      readinessFailureAvailability,
    ]),
    data: view,
  };
}

export async function readLeadDetail(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
  handoffUuid: string;
}): Promise<FeatureRead<LeadDetailView>> {
  const outcome = await readEngineOperation(() =>
    input.transport.readLeadHandoff({ handoffUuid: input.handoffUuid }),
  );

  const handoffRow = outcome.status === "content" ? outcome.data.leadHandoff : null;

  // The PII gate is unconditional this phase: no confirmed capability grants
  // contact details. If the read itself was also denied, both facts show.
  const piiAvailability: Availability = {
    code: "permission-denied",
    detail: LEAD_CONTACT_PII_NOTE,
  };
  const failureAvailability =
    outcome.status === "unavailable" || outcome.status === "engine-error"
      ? engineOutcomeAvailability("leads", outcome)
      : null;

  return {
    availability: combineAvailabilities([piiAvailability, failureAvailability]),
    data: {
      handoff: handoffRow ? rowViewFor(handoffRow) : null,
      contactDetails: null,
      contactPermission: { granted: false, note: LEAD_CONTACT_PII_NOTE },
    },
  };
}
