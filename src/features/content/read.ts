import "server-only";

/**
 * L4, content feature — server-side reads over the sealed data seam (W-03
 * preview, contract v0.3). The decision queue and document lineage are views
 * over decisionRequestList and contentDocument(versions)(ByDocument). A
 * pending decision row carries the binding its decision form sends
 * (DECISION_IDENTITY_NOTE); the write itself lives in
 * src/server/content-decision.ts.
 */

import type { AuthorizedScope } from "@/types/gateway";
import type { EngineReadTransport } from "@/types/engine-transport";
import type {
  ContentDocument,
  ContentVersion,
  DecisionRequest,
} from "@/gql/documents";
import { readEngineOperation } from "@/server/engine-read";
import type { FeatureRead } from "@/lib/read-outcome";
import {
  combineAvailabilities,
  engineOutcomeAvailability,
  gateOpenAvailability,
} from "@/lib/read-outcome";
import type { SiteReadinessView } from "@/types/read-views";
import { type DecisionBinding, pendingRowBinding } from "@/types/content-decision";

/**
 * The human-identity rule E-05 proved at the engine: a content decision is
 * recorded under the signed-in person's gateway principal, and a
 * caller-supplied `approved_by` argument is rejected (FORBIDDEN) — it
 * exists in the surface only so forged callers are caught. Rendered as an
 * explicit note, never a working control.
 */
export const DECISION_IDENTITY_NOTE =
  "Content decisions are recorded under the signed-in person; approved_by is rejected by the engine.";

export type DocumentRowView = {
  documentUuid: string | null;
  siteUuid: string | null;
  collectionUuid: string | null;
  slug: string | null;
  title: string | null;
  documentType: string | null;
  source: string | null;
  revision: number | null;
  updatedAt: string | null;
};

export type DocumentListView = {
  rows: ReadonlyArray<DocumentRowView>;
  /** Row count derived from the successful read, never an invented total. */
  returnedRows: number;
};

function documentViewFor(row: ContentDocument): DocumentRowView {
  return {
    documentUuid: row.documentUuid,
    siteUuid: row.siteUuid,
    collectionUuid: row.collectionUuid,
    slug: row.slug,
    title: row.title,
    documentType: row.documentType,
    source: row.source,
    revision: row.revision,
    updatedAt: row.updatedAt,
  };
}

export async function readContentDocumentsView(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
  vars?: { documentType?: string; pageNumber?: number; limit?: number };
}): Promise<FeatureRead<DocumentListView>> {
  const listOutcome = await readEngineOperation(() =>
    input.transport.readContentDocumentList({
      siteUuid: input.scope.siteUuid,
      ...(input.vars ?? {}),
    }),
  );

  if (listOutcome.status !== "content") {
    return {
      availability: engineOutcomeAvailability("content", listOutcome),
      data: null,
    };
  }

  const listRows = listOutcome.data.contentDocumentList?.contentDocumentList ?? null;
  if (listRows === null || listRows.length === 0) {
    return {
      availability: engineOutcomeAvailability("content", { status: "empty" }),
      data: null,
    };
  }

  const rows = listRows.map(documentViewFor);
  return { availability: null, data: { rows, returnedRows: rows.length } };
}

export type VersionRowView = {
  versionUuid: string | null;
  documentUuid: string | null;
  localeContentUuid: string | null;
  locale: string | null;
  versionNo: number | null;
  contentHash: string | null;
  sourceType: string | null;
  sourceRef: string | null;
  createdBy: string | null;
  createdAt: string | null;
};

export type VersionLineageView = {
  documentUuid: string;
  rows: ReadonlyArray<VersionRowView>;
  returnedRows: number;
};

function versionViewFor(row: ContentVersion): VersionRowView {
  return {
    versionUuid: row.versionUuid,
    documentUuid: row.documentUuid,
    localeContentUuid: row.localeContentUuid,
    locale: row.locale,
    versionNo: row.versionNo,
    contentHash: row.contentHash,
    sourceType: row.sourceType,
    sourceRef: row.sourceRef,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
  };
}

export async function readContentVersionLineage(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
  documentUuid: string;
}): Promise<FeatureRead<VersionLineageView>> {
  const lineageOutcome = await readEngineOperation(() =>
    input.transport.readContentDocumentVersions({
      documentUuid: input.documentUuid,
    }),
  );

  if (lineageOutcome.status !== "content") {
    return {
      availability: engineOutcomeAvailability("content", lineageOutcome),
      data: null,
    };
  }

  const rows = lineageOutcome.data.contentDocumentVersionsByDocument?.contentVersionList ?? [];
  return {
    availability: null,
    data: {
      documentUuid: input.documentUuid,
      rows: rows.map(versionViewFor),
      returnedRows: rows.length,
    },
  };
}

export type DecisionRowView = {
  requestUuid: string | null;
  subjectType: string | null;
  subjectUuid: string | null;
  subjectHash: string | null;
  requestType: string | null;
  requestedBy: string | null;
  status: string | null;
  resolvedDecisionUuid: string | null;
  revision: number | null;
  /** The binding a decision form sends; a row that is not pending has none. */
  binding: DecisionBinding | null;
  updatedAt: string | null;
};

export type DecisionQueueView = {
  rows: ReadonlyArray<DecisionRowView>;
  returnedRows: number;
  /** The explicit human-identity note; rendering it is not a control. */
  identityNote: string;
  readiness: SiteReadinessView | null;
};

function decisionViewFor(row: DecisionRequest): DecisionRowView {
  return {
    requestUuid: row.requestUuid,
    subjectType: row.subjectType,
    subjectUuid: row.subjectUuid,
    subjectHash: row.subjectHash,
    requestType: row.requestType,
    requestedBy: row.requestedBy,
    status: row.status,
    resolvedDecisionUuid: row.resolvedDecisionUuid,
    revision: row.revision,
    binding: pendingRowBinding(row),
    updatedAt: row.updatedAt,
  };
}

export async function readDecisionQueueView(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
  vars?: { status?: string; pageNumber?: number; limit?: number };
}): Promise<FeatureRead<DecisionQueueView>> {
  const queueOutcome = await readEngineOperation(() =>
    input.transport.readDecisionRequestList({ ...(input.vars ?? {}) }),
  );
  const availability = engineOutcomeAvailability("content", queueOutcome);
  let returnedRows = 0;
  if (queueOutcome.status !== "content") {
    return { availability, data: null };
  }
  const queueRows = queueOutcome.data.decisionRequestList?.decisionRequestList ?? [];
  const rows = queueRows.map(decisionViewFor);
  returnedRows = rows.length;

  const readinessOutcome = await readEngineOperation(() =>
    input.transport.readSiteReadiness({ siteId: input.scope.siteUuid }),
  );
  const readinessRow =
    readinessOutcome.status === "content" ? readinessOutcome.data.siteReadiness : null;
  const gateAvailability = readinessRow
    ? gateOpenAvailability("content", readinessRow.openGates)
    : null;
  const readinessFailureAvailability =
    readinessOutcome.status === "unavailable" || readinessOutcome.status === "engine-error"
      ? engineOutcomeAvailability("content", readinessOutcome)
      : null;

  const view: DecisionQueueView = {
    rows,
    returnedRows,
    identityNote: DECISION_IDENTITY_NOTE,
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

export type ContentView = {
  documents: DocumentListView;
  decisions: DecisionQueueView;
};

/**
 * The content-screen view as the index page shows it: the document list and
 * the decision queue of the authorized site. Per-document version lineage
 * hangs off a chosen document and stays on a future subpage.
 */
export async function readContentView(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
}): Promise<FeatureRead<ContentView>> {
  const [documentsRead, decisionsRead] = await Promise.all([
    readContentDocumentsView(input),
    readDecisionQueueView(input),
  ]);
  if (documentsRead.data === null) {
    return {
      availability: documentsRead.availability,
      data: null,
    };
  }
  if (decisionsRead.data === null) {
    return {
      availability: decisionsRead.availability,
      data: null,
    };
  }
  return {
    availability: combineAvailabilities([
      documentsRead.availability,
      decisionsRead.availability,
    ]),
    data: { documents: documentsRead.data, decisions: decisionsRead.data },
  };
}

