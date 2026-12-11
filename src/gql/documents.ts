/**
 * L1 — home of engine GraphQL read documents.
 *
 * The contract is the mirrored schema snapshot
 * (src/gql/engine-schema.graphql, engine commit
 * a2cc5361d0c075410f4ca5aa0c52a276d00f517f, contract v0.3: adds content
 * governance documents, locale content, content versions and decision
 * requests; purely additive to v0.2).
 * Every document below is derived from a Query field of that snapshot and
 * is checked against the mirror by tests/gql-contract.test.ts. Phase 0/1
 * ships query documents only, and none of them is dispatched: the fetch
 * path lives in src/server and src/clients, and wiring a dispatch is a
 * later phase. The mutation dispatch ban holds by construction (no
 * mutation documents at all) and the guard keeps it honest: a read
 * document that mentions a mutation is a violation (kickoff §6, plan §12
 * guard).
 */

export type EngineReadDocument<V = unknown, R = unknown> = {
  name: string;
  document: string;
  /** Phantom anchors for the declared variable and result types. */
  vars?: V;
  result?: R;
};

export class ReadOnlyDocumentError extends Error {}

export function assertReadDocumentsStayReadOnly(
  documents: ReadonlyArray<EngineReadDocument>,
): void {
  for (const entry of documents) {
    if (/\bmutation\b/i.test(entry.document)) {
      throw new ReadOnlyDocumentError(`Read document "${entry.name}" mentions a mutation`);
    }
  }
}

/** Scalar markers carried over from the snapshot. */
export type EngineDateTime = string;
export type EngineJson = string;

export interface Site {
  partitionKey: string | null;
  tenantUuid: string | null;
  siteUuid: string | null;
  origin: string | null;
  allowedLocales: string[] | null;
  sourceLocale: string | null;
  authorityMode: string | null;
  activeConfigVersionUuid: string | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
  activeAssistantConfigVersion: EngineJson | null;
}

export interface SiteList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  siteList: Site[] | null;
}

export interface AssistantConfigVersion {
  partitionKey: string | null;
  configVersionUuid: string | null;
  siteUuid: string | null;
  versionNo: number | null;
  status: string | null;
  knowledgeScope: EngineJson | null;
  allowedLeadFields: string[] | null;
  allowedTools: string[] | null;
  disclosure: EngineJson | null;
  consentPolicyVersion: string | null;
  modelProvider: string | null;
  modelName: string | null;
  modelTermsVersion: string | null;
  sessionExpiryPolicy: EngineJson | null;
  approvedAt: EngineDateTime | null;
  approvedBy: string | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface AssistantConfigVersionList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  assistantConfigVersionList: AssistantConfigVersion[] | null;
}

export interface MarketingConnection {
  partitionKey: string | null;
  connectionUuid: string | null;
  siteUuid: string | null;
  mappedEndpoint: string | null;
  mappedPartition: string | null;
  contractVersion: string | null;
  allowedOperations: string[] | null;
  readinessEvidence: EngineJson | null;
  status: string | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface MarketingConnectionList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  marketingConnectionList: MarketingConnection[] | null;
}

export interface LeadHandoff {
  partitionKey: string | null;
  handoffUuid: string | null;
  sessionUuid: string | null;
  siteUuid: string | null;
  marketingConnectionUuid: string | null;
  submissionKey: string | null;
  confirmedPayloadHmac: string | null;
  consentPolicyVersion: string | null;
  remoteReceiptReference: string | null;
  recoveryState: string | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface LeadHandoffList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  leadHandoffList: LeadHandoff[] | null;
}

export interface StateTransition {
  partitionKey: string | null;
  transitionUuid: string | null;
  siteUuid: string | null;
  entityType: string | null;
  entityUuid: string | null;
  fromState: string | null;
  toState: string | null;
  trigger: string | null;
  actorKind: string | null;
  actorPrincipal: string | null;
  correlationId: string | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface StateTransitionList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  stateTransitionList: StateTransition[] | null;
}

export interface ContentDocument {
  partitionKey: string | null;
  documentUuid: string | null;
  siteUuid: string | null;
  collectionUuid: string | null;
  slug: string | null;
  title: string | null;
  documentType: string | null;
  source: string | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface ContentDocumentList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  contentDocumentList: ContentDocument[] | null;
}

export interface LocaleContent {
  partitionKey: string | null;
  localeContentUuid: string | null;
  siteUuid: string | null;
  documentUuid: string | null;
  locale: string | null;
  status: string | null;
  content: EngineJson | null;
  source: string | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface ContentVersion {
  partitionKey: string | null;
  versionUuid: string | null;
  siteUuid: string | null;
  documentUuid: string | null;
  localeContentUuid: string | null;
  locale: string | null;
  versionNo: number | null;
  contentHash: string | null;
  content: EngineJson | null;
  sourceType: string | null;
  sourceRef: string | null;
  sourceHash: string | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface ContentVersionList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  contentVersionList: ContentVersion[] | null;
}

export interface DecisionRequest {
  partitionKey: string | null;
  requestUuid: string | null;
  siteUuid: string | null;
  subjectType: string | null;
  subjectUuid: string | null;
  subjectHash: string | null;
  requestType: string | null;
  requestedBy: string | null;
  status: string | null;
  resolvedDecisionUuid: string | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface DecisionRequestList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  decisionRequestList: DecisionRequest[] | null;
}

export interface SiteReadiness {
  siteId: string;
  configVersionState: string;
  marketingConnectionState: string;
  intakeCertified: boolean;
  openGates: string[];
  expiredSessions: number;
  pendingReconciliations: number;
  openMonitoringEvents: number;
  recentFailedAttempts: number;
}

export type PingVars = Record<never, never>;
export type PingResult = { ping: string | null };
export const pingQuery: EngineReadDocument<PingVars, PingResult> = {
  name: "ping",
  document: `query PingQuery {
  ping
}`,
};

export type SiteReadinessQueryVars = { siteId: string };
export type SiteReadinessQueryResult = { siteReadiness: SiteReadiness | null };
export const siteReadinessQuery: EngineReadDocument<
  SiteReadinessQueryVars,
  SiteReadinessQueryResult
> = {
  name: "siteReadiness",
  document: `query SiteReadinessQuery($siteId: ID!) {
  siteReadiness(siteId: $siteId) {
    siteId
    configVersionState
    marketingConnectionState
    intakeCertified
    openGates
    expiredSessions
    pendingReconciliations
    openMonitoringEvents
    recentFailedAttempts
  }
}`,
};

export type SiteQueryVars = { siteUuid?: string };
export type SiteQueryResult = { site: Site | null };
export const siteQuery: EngineReadDocument<SiteQueryVars, SiteQueryResult> = {
  name: "site",
  document: `query SiteQuery($siteUuid: String) {
  site(siteUuid: $siteUuid) {
    partitionKey
    tenantUuid
    siteUuid
    origin
    allowedLocales
    sourceLocale
    authorityMode
    activeConfigVersionUuid
    revision
    createdBy
    createdAt
    updatedBy
    updatedAt
    activeAssistantConfigVersion
  }
}`,
};

export type SiteListQueryVars = {
  pageNumber?: number;
  limit?: number;
  origin?: string;
  authorityMode?: string;
};
export type SiteListQueryResult = { siteList: SiteList | null };
export const siteListQuery: EngineReadDocument<SiteListQueryVars, SiteListQueryResult> = {
  name: "siteList",
  document: `query SiteListQuery($pageNumber: Int, $limit: Int, $origin: String, $authorityMode: String) {
  siteList(pageNumber: $pageNumber, limit: $limit, origin: $origin, authorityMode: $authorityMode) {
    pageSize
    pageNumber
    total
    siteList {
      partitionKey
      tenantUuid
      siteUuid
      origin
      allowedLocales
      sourceLocale
      authorityMode
      activeConfigVersionUuid
      revision
      createdBy
      createdAt
      updatedBy
      updatedAt
      activeAssistantConfigVersion
    }
  }
}`,
};

export type AssistantConfigVersionsQueryVars = {
  siteUuid?: string;
  status?: string;
  pageNumber?: number;
  limit?: number;
};
export type AssistantConfigVersionsQueryResult = {
  assistantConfigVersionsBySite: AssistantConfigVersionList | null;
};
export const assistantConfigVersionsBySiteQuery: EngineReadDocument<
  AssistantConfigVersionsQueryVars,
  AssistantConfigVersionsQueryResult
> = {
  name: "assistantConfigVersionsBySite",
  document: `query AssistantConfigVersionsBySiteQuery($siteUuid: String, $status: String, $pageNumber: Int, $limit: Int) {
  assistantConfigVersionsBySite(siteUuid: $siteUuid, status: $status, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    assistantConfigVersionList {
      partitionKey
      configVersionUuid
      siteUuid
      versionNo
      status
      knowledgeScope
      allowedLeadFields
      allowedTools
      disclosure
      consentPolicyVersion
      modelProvider
      modelName
      modelTermsVersion
      sessionExpiryPolicy
      approvedAt
      approvedBy
      revision
      createdBy
      createdAt
      updatedBy
      updatedAt
    }
  }
}`,
};

export type MarketingConnectionsQueryVars = {
  siteUuid?: string;
  status?: string;
  pageNumber?: number;
  limit?: number;
};
export type MarketingConnectionsQueryResult = {
  marketingConnectionsBySite: MarketingConnectionList | null;
};
export const marketingConnectionsBySiteQuery: EngineReadDocument<
  MarketingConnectionsQueryVars,
  MarketingConnectionsQueryResult
> = {
  name: "marketingConnectionsBySite",
  document: `query MarketingConnectionsBySiteQuery($siteUuid: String, $status: String, $pageNumber: Int, $limit: Int) {
  marketingConnectionsBySite(siteUuid: $siteUuid, status: $status, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    marketingConnectionList {
      partitionKey
      connectionUuid
      siteUuid
      mappedEndpoint
      mappedPartition
      contractVersion
      allowedOperations
      readinessEvidence
      status
      revision
      createdBy
      createdAt
      updatedBy
      updatedAt
    }
  }
}`,
};

export type LeadHandoffQueryVars = { handoffUuid?: string };
export type LeadHandoffQueryResult = { leadHandoff: LeadHandoff | null };
export const leadHandoffQuery: EngineReadDocument<LeadHandoffQueryVars, LeadHandoffQueryResult> = {
  name: "leadHandoff",
  document: `query LeadHandoffQuery($handoffUuid: String) {
  leadHandoff(handoffUuid: $handoffUuid) {
    partitionKey
    handoffUuid
    sessionUuid
    siteUuid
    marketingConnectionUuid
    submissionKey
    confirmedPayloadHmac
    consentPolicyVersion
    remoteReceiptReference
    recoveryState
    revision
    createdBy
    createdAt
    updatedBy
    updatedAt
  }
}`,
};

export type LeadHandoffListQueryVars = {
  recoveryState?: string;
  sessionUuid?: string;
  siteUuid?: string;
  pageNumber?: number;
  limit?: number;
};
export type LeadHandoffListQueryResult = { leadHandoffList: LeadHandoffList | null };
export const leadHandoffListQuery: EngineReadDocument<
  LeadHandoffListQueryVars,
  LeadHandoffListQueryResult
> = {
  name: "leadHandoffList",
  document: `query LeadHandoffListQuery($recoveryState: String, $sessionUuid: String, $siteUuid: String, $pageNumber: Int, $limit: Int) {
  leadHandoffList(recoveryState: $recoveryState, sessionUuid: $sessionUuid, siteUuid: $siteUuid, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    leadHandoffList {
      partitionKey
      handoffUuid
      sessionUuid
      siteUuid
      marketingConnectionUuid
      submissionKey
      confirmedPayloadHmac
      consentPolicyVersion
      remoteReceiptReference
      recoveryState
      revision
      createdBy
      createdAt
      updatedBy
      updatedAt
    }
  }
}`,
};

export type StateTransitionsQueryVars = {
  entityType?: string;
  entityUuid?: string;
  pageNumber?: number;
  limit?: number;
};
export type StateTransitionsQueryResult = {
  stateTransitionsBySubject: StateTransitionList | null;
};
export const stateTransitionsBySubjectQuery: EngineReadDocument<
  StateTransitionsQueryVars,
  StateTransitionsQueryResult
> = {
  name: "stateTransitionsBySubject",
  document: `query StateTransitionsBySubjectQuery($entityType: String, $entityUuid: String, $pageNumber: Int, $limit: Int) {
  stateTransitionsBySubject(entityType: $entityType, entityUuid: $entityUuid, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    stateTransitionList {
      partitionKey
      transitionUuid
      siteUuid
      entityType
      entityUuid
      fromState
      toState
      trigger
      actorKind
      actorPrincipal
      correlationId
      createdBy
      createdAt
      updatedBy
      updatedAt
    }
  }
}`,
};

export type ContentDocumentQueryVars = { documentUuid: string };
export type ContentDocumentQueryResult = { contentDocument: ContentDocument | null };
export const contentDocumentQuery: EngineReadDocument<
  ContentDocumentQueryVars,
  ContentDocumentQueryResult
> = {
  name: "contentDocument",
  document: `query ContentDocumentQuery($documentUuid: ID!) {
  contentDocument(documentUuid: $documentUuid) {
    partitionKey
    documentUuid
    siteUuid
    collectionUuid
    slug
    title
    documentType
    source
    revision
    createdBy
    createdAt
    updatedBy
    updatedAt
  }
}`,
};

export type ContentDocumentListQueryVars = {
  siteUuid?: string;
  documentType?: string;
  pageNumber?: number;
  limit?: number;
};
export type ContentDocumentListQueryResult = {
  contentDocumentList: ContentDocumentList | null;
};
export const contentDocumentListQuery: EngineReadDocument<
  ContentDocumentListQueryVars,
  ContentDocumentListQueryResult
> = {
  name: "contentDocumentList",
  document: `query ContentDocumentListQuery($siteUuid: String, $documentType: String, $pageNumber: Int, $limit: Int) {
  contentDocumentList(siteUuid: $siteUuid, documentType: $documentType, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    contentDocumentList {
      partitionKey
      documentUuid
      siteUuid
      collectionUuid
      slug
      title
      documentType
      source
      revision
      createdBy
      createdAt
      updatedBy
      updatedAt
    }
  }
}`,
};

export type ContentDocumentVersionsQueryVars = {
  documentUuid: string;
  pageNumber?: number;
  limit?: number;
};
export type ContentDocumentVersionsQueryResult = {
  contentDocumentVersionsByDocument: ContentVersionList | null;
};
export const contentDocumentVersionsByDocumentQuery: EngineReadDocument<
  ContentDocumentVersionsQueryVars,
  ContentDocumentVersionsQueryResult
> = {
  name: "contentDocumentVersionsByDocument",
  document: `query ContentDocumentVersionsByDocumentQuery($documentUuid: ID!, $pageNumber: Int, $limit: Int) {
  contentDocumentVersionsByDocument(documentUuid: $documentUuid, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    contentVersionList {
      partitionKey
      versionUuid
      siteUuid
      documentUuid
      localeContentUuid
      locale
      versionNo
      contentHash
      content
      sourceType
      sourceRef
      sourceHash
      revision
      createdBy
      createdAt
      updatedBy
      updatedAt
    }
  }
}`,
};

export type DecisionRequestListQueryVars = {
  status?: string;
  pageNumber?: number;
  limit?: number;
};
export type DecisionRequestListQueryResult = {
  decisionRequestList: DecisionRequestList | null;
};
export const decisionRequestListQuery: EngineReadDocument<
  DecisionRequestListQueryVars,
  DecisionRequestListQueryResult
> = {
  name: "decisionRequestList",
  document: `query DecisionRequestListQuery($status: String, $pageNumber: Int, $limit: Int) {
  decisionRequestList(status: $status, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    decisionRequestList {
      partitionKey
      requestUuid
      siteUuid
      subjectType
      subjectUuid
      subjectHash
      requestType
      requestedBy
      status
      resolvedDecisionUuid
      revision
      createdBy
      createdAt
      updatedBy
      updatedAt
    }
  }
}`,
};

/** Query documents only; mutation documents are banned in the read phase. */
export const readDocuments: ReadonlyArray<EngineReadDocument> = [
  pingQuery,
  siteReadinessQuery,
  siteQuery,
  siteListQuery,
  assistantConfigVersionsBySiteQuery,
  marketingConnectionsBySiteQuery,
  leadHandoffQuery,
  leadHandoffListQuery,
  stateTransitionsBySubjectQuery,
  contentDocumentQuery,
  contentDocumentListQuery,
  contentDocumentVersionsByDocumentQuery,
  decisionRequestListQuery,
];
