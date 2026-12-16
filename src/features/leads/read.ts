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
 *
 * `readLeadHandoffDetail` (W-01 live receipt) reads one handoff through the
 * same transport port and renders the recorded receipt fields verbatim.
 * The handoff carries no contact PII by engine construction (E-PII-01), but
 * the workbench does not trust that for rendering: any payload field that is
 * contact PII, by name or by value, is replaced with the E-PII-01 marker
 * before it reaches a view. A transport that is still pending yields the
 * screen's pending state, never content.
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

/** Replaces every contact-PII value in a receipt payload (engine E-PII-01). */
export const E_PII_01_REDACTION = "[redacted: E-PII-01]";

/** Payload keys that are contact PII wherever they appear (plan §5.2). */
const CONTACT_PII_KEYS: Record<string, true> = {
  email: true,
  phone: true,
  telephone: true,
  mobile: true,
  sms: true,
  text: true,
  message: true,
  transcript: true,
  given_name: true,
  family_name: true,
  full_name: true,
  name: true,
  contact: true,
  contact_details: true,
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** E.164 only: a bare digit string may be a receipt reference and stays verbatim. */
const PHONE_PATTERN = /^\+[1-9]\d{7,14}$/;

export type LeadHandoffDetailView = {
  /** Recorded coordination and receipt fields, verbatim as the engine recorded them; `null` = not recorded. */
  receipt: {
    handoffUuid: string | null;
    siteUuid: string | null;
    sourceConnectionUuid: string | null;
    submissionKey: string | null;
    confirmedPayloadHmac: string | null;
    consentPolicyVersion: string | null;
    remoteReceiptReference: string | null;
    recoveryState: string | null;
    revision: number | null;
    submittedAt: string | null;
    updatedAt: string | null;
  };
  /** Payload fields replaced by the E-PII-01 marker; contact PII never enters the view. */
  redactedFields: readonly string[];
  contactPermission: { granted: false; note: string };
};

type Redaction = { value: unknown; redacted: readonly string[] };

/** `path` names the field being read (`contact.note` below the root); arrays share their key. */
function redactValue(path: string, value: unknown): Redaction {
  if (typeof value === "string") {
    const contactPii =
      path.toLowerCase() in CONTACT_PII_KEYS ||
      EMAIL_PATTERN.test(value) ||
      PHONE_PATTERN.test(value);
    return contactPii ? { value: E_PII_01_REDACTION, redacted: [path] } : { value, redacted: [] };
  }
  if (Array.isArray(value)) {
    const entries = value.map((entry) => redactValue(path, entry));
    return {
      value: entries.map((entry) => entry.value),
      redacted: entries.flatMap((entry) => entry.redacted),
    };
  }
  if (value !== null && typeof value === "object") {
    const redacted: string[] = [];
    const redactedRecord: Record<string, unknown> = {};
    for (const [childKey, child] of Object.entries(value as Record<string, unknown>)) {
      const entry = redactValue(path === "" ? childKey : `${path}.${childKey}`, child);
      redactedRecord[childKey] = entry.value;
      redacted.push(...entry.redacted);
    }
    return { value: redactedRecord, redacted };
  }
  return { value, redacted: [] };
}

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

/**
 * Reads one lead handoff's recorded receipt fields through the transport
 * port (W-01 live receipt). `scope` is the authorized site: a handoff
 * recorded on another site is denied, never rendered. A pending transport
 * yields the screen's pending state with no content.
 */
export async function readLeadHandoffDetail(
  transport: EngineReadTransport,
  scope: AuthorizedScope,
  handoffUuid: string,
): Promise<FeatureRead<LeadHandoffDetailView>> {
  const outcome = await readEngineOperation(() =>
    transport.readLeadHandoff({ handoffUuid }),
  );
  if (outcome.status === "content") {
    const row = outcome.data.leadHandoff;
    if (row === null) {
      return {
        availability: engineOutcomeAvailability("leads", { status: "empty" }),
        data: null,
      };
    }
    if (row.siteUuid !== scope.siteUuid) {
      return {
        availability: {
          code: "permission-denied",
          detail: `The handoff is recorded on site ${row.siteUuid}, outside the authorized site ${scope.siteUuid}; nothing is rendered.`,
        },
        data: null,
      };
    }
    // Every replacement is a string for a string, so the recorded shape holds.
    const redacted = redactValue("", row);
    const handoff = redacted.value as LeadHandoff;
    return {
      availability: null,
      data: {
        receipt: {
          handoffUuid: handoff.handoffUuid,
          siteUuid: handoff.siteUuid,
          sourceConnectionUuid: handoff.marketingConnectionUuid,
          submissionKey: handoff.submissionKey,
          confirmedPayloadHmac: handoff.confirmedPayloadHmac,
          consentPolicyVersion: handoff.consentPolicyVersion,
          remoteReceiptReference: handoff.remoteReceiptReference,
          recoveryState: handoff.recoveryState,
          revision: handoff.revision,
          submittedAt: handoff.createdAt,
          updatedAt: handoff.updatedAt,
        },
        redactedFields: [...new Set(redacted.redacted)],
        contactPermission: { granted: false, note: LEAD_CONTACT_PII_NOTE },
      },
    };
  }

  // pending, unavailable and engine-error each map to their own state here.
  return { availability: engineOutcomeAvailability("leads", outcome), data: null };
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
