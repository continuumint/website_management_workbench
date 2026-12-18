/**
 * L1 — home of engine GraphQL read documents.
 * (src/gql/engine-schema.graphql, engine commit
 * b88d40db9d994c6427bbbb03b6e9afcf86665cfa, contract v0.7: adds the
 * social surface — post drafts with frozen versions carrying the
 * platform-bound post hash, per-destination publications with
 * append-only observations and reconciliation, and social account
 * connections; purely additive to v0.6). Every document below is derived from a Query field of
 * that snapshot and is checked against the mirror by tests/gql-contract.test.ts.
 * Phase 0/1
 * ships query documents only, and none of them is dispatched: the fetch
 * path lives in src/server and src/clients, and wiring a dispatch is a
 * later phase. The mutation dispatch ban holds by construction (the read
 * documents are the only ones registered in `readDocuments`) and the guard
 * keeps it honest: a read document that mentions a mutation is a violation
 * (kickoff §6, plan §12 guard). The two exceptions are `createTenantMutation`,
 * the administration mutation of the identity plan (§11.3) dispatched by
 * src/server/engine.ts, and `recordContentDecisionMutation`, the human
 * content decision dispatched by src/server/content-decision.ts; neither is
 * registered as a read.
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
export interface ReleaseManifest {
  partitionKey: string | null;
  manifestUuid: string | null;
  siteUuid: string | null;
  targetUuid: string | null;
  title: string | null;
  status: string | null;
  manifestHash: string | null;
  itemCount: number | null;
  frozenBy: string | null;
  frozenAt: EngineDateTime | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface ReleaseManifestList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  releaseManifestList: ReleaseManifest[] | null;
}

export interface ReleaseItem {
  partitionKey: string | null;
  itemUuid: string | null;
  manifestUuid: string | null;
  itemIndex: number | null;
  itemType: string | null;
  subjectUuid: string | null;
  subjectHash: string | null;
  exactVersion: string | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface ReleaseItemList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  releaseItemList: ReleaseItem[] | null;
}

export interface DeployRun {
  partitionKey: string | null;
  deployRunUuid: string | null;
  manifestUuid: string | null;
  siteUuid: string | null;
  targetUuid: string | null;
  manifestHash: string | null;
  status: string | null;
  outcome: string | null;
  evidence: EngineJson | null;
  fenceToken: string | null;
  fenceTokenHash: string | null;
  leaseSeconds: number | null;
  leaseExpiresAt: EngineDateTime | null;
  startedBy: string | null;
  startedAt: EngineDateTime | null;
  completedAt: EngineDateTime | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface DeployRunList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  deployRunList: DeployRun[] | null;
}


export interface TranslationPolicyVersion {
  partitionKey: string | null;
  policyUuid: string | null;
  siteUuid: string | null;
  version: number | null;
  requiredLocales: string[] | null;
  optionalLocales: string[] | null;
  staleAfterHours: number | null;
  status: string | null;
  supersededByUuid: string | null;
  requiredLocaleCount: number | null;
  optionalLocaleCount: number | null;
  hasRequiredLocales: boolean | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface Artifact {
  partitionKey: string | null;
  artifactUuid: string | null;
  siteUuid: string | null;
  kind: string | null;
  locale: string | null;
  generatedFromPolicyUuid: string | null;
  generatedFromContentVersionUuids: string[] | null;
  contentHash: string | null;
  content: string | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface ArtifactList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  artifactList: Artifact[] | null;
}

export interface AnalyticsConnection {
  partitionKey: string | null;
  connectionUuid: string | null;
  siteUuid: string | null;
  source: string | null;
  propertyRef: string | null;
  credentialRef: string | null;
  mappingNotes: EngineJson | null;
  duplicateWindowHours: number | null;
  status: string | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface AnalyticsConnectionList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  analyticsConnectionList: AnalyticsConnection[] | null;
}

export interface MetricsSnapshot {
  partitionKey: string | null;
  snapshotUuid: string | null;
  siteUuid: string | null;
  analyticsConnectionUuid: string | null;
  source: string | null;
  windowStart: EngineDateTime | null;
  windowEnd: EngineDateTime | null;
  timezone: string | null;
  data: EngineJson | null;
  complete: boolean | null;
  missingSources: string[] | null;
  snapshotHash: string | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface MetricsSnapshotList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  metricsSnapshotList: MetricsSnapshot[] | null;
}
export type PingVars = Record<never, never>;
export interface GEOObservation {
  observationHash: string | null;
  partitionKey: string | null;
  observationUuid: string | null;
  siteUuid: string | null;
  queryCohort: string | null;
  locale: string | null;
  surface: string | null;
  status: string | null;
  observedAt: EngineDateTime | null;
  citationRefs: string[] | null;
  evidenceNotes: EngineJson | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface GEOObservationList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  geoObservationList: GEOObservation[] | null;
}

export interface ContentInsight {
  partitionKey: string | null;
  insightUuid: string | null;
  siteUuid: string | null;
  hypothesis: string | null;
  baselineWindowStart: EngineDateTime | null;
  baselineWindowEnd: EngineDateTime | null;
  comparisonWindowStart: EngineDateTime | null;
  comparisonWindowEnd: EngineDateTime | null;
  baselineContentVersionUuid: string | null;
  confounderNotes: EngineJson | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface ContentInsightList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  contentInsightList: ContentInsight[] | null;
}

export interface EnhancementProposal {
  partitionKey: string | null;
  proposalUuid: string | null;
  siteUuid: string | null;
  insightUuid: string | null;
  baselineContentVersionUuid: string | null;
  targetContentVersionUuid: string | null;
  proposedText: string | null;
  limitations: EngineJson | null;
  status: string | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface EnhancementProposalList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  enhancementProposalList: EnhancementProposal[] | null;
}

export interface GithubRepository {
  partitionKey: string | null;
  repositoryUuid: string | null;
  siteUuid: string | null;
  repoOwner: string | null;
  repoName: string | null;
  mappingNotes: EngineJson | null;
  duplicateWindowHours: number | null;
  status: string | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface GithubRepositoryList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  githubRepositoryList: GithubRepository[] | null;
}

export interface DomainAssignment {
  partitionKey: string | null;
  assignmentUuid: string | null;
  siteUuid: string | null;
  domain: string | null;
  provider: string | null;
  mappingNotes: EngineJson | null;
  duplicateWindowHours: number | null;
  status: string | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface DomainAssignmentList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  domainAssignmentList: DomainAssignment[] | null;
}

export interface SocialAccountConnection {
  partitionKey: string | null;
  connectionUuid: string | null;
  siteUuid: string | null;
  tenantUuid: string | null;
  platform: string | null;
  accountHandle: string | null;
  credentialRef: string | null;
  mappingNotes: EngineJson | null;
  status: string | null;
  linkedBy: string | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface SocialAccountConnectionList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  socialAccountConnectionList: SocialAccountConnection[] | null;
}

export interface SocialPostDraft {
  partitionKey: string | null;
  draftUuid: string | null;
  siteUuid: string | null;
  tenantUuid: string | null;
  platform: string | null;
  body: string | null;
  mediaRefs: string[] | null;
  linkMetadata: EngineJson | null;
  status: string | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface SocialPostDraftList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  socialPostDraftList: SocialPostDraft[] | null;
}

export interface SocialPostVersion {
  partitionKey: string | null;
  versionUuid: string | null;
  draftUuid: string | null;
  siteUuid: string | null;
  tenantUuid: string | null;
  platform: string | null;
  body: string | null;
  mediaRefs: string[] | null;
  linkMetadata: EngineJson | null;
  postHash: string | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface SocialPostVersionList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  socialPostVersionList: SocialPostVersion[] | null;
}

export interface SocialPublication {
  partitionKey: string | null;
  publicationUuid: string | null;
  versionUuid: string | null;
  draftUuid: string | null;
  siteUuid: string | null;
  destination: string | null;
  platform: string | null;
  postHash: string | null;
  status: string | null;
  outcome: string | null;
  providerRefs: string[] | null;
  observationEvidence: EngineJson | null;
  fenceToken: string | null;
  fenceTokenHash: string | null;
  reconciliation: EngineJson | null;
  leaseSeconds: number | null;
  leaseExpiresAt: EngineDateTime | null;
  startedBy: string | null;
  completedAt: EngineDateTime | null;
  revision: number | null;
  createdBy: string | null;
  createdAt: EngineDateTime | null;
  updatedBy: string | null;
  updatedAt: EngineDateTime | null;
}

export interface SocialPublicationList {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
  socialPublicationList: SocialPublication[] | null;
}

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

export type ReleaseManifestQueryVars = { manifestUuid: string };
export type ReleaseManifestQueryResult = { releaseManifest: ReleaseManifest | null };
export const releaseManifestQuery: EngineReadDocument<
  ReleaseManifestQueryVars,
  ReleaseManifestQueryResult
> = {
  name: "releaseManifest",
  document: `query ReleaseManifestQuery($manifestUuid: ID!) {
  releaseManifest(manifestUuid: $manifestUuid) {
    partitionKey
    manifestUuid
    siteUuid
    targetUuid
    title
    status
    manifestHash
    itemCount
    frozenBy
    frozenAt
    revision
    createdBy
    createdAt
    updatedBy
    updatedAt
  }
}`,
};

export type ReleaseManifestListQueryVars = {
  status?: string;
  pageNumber?: number;
  limit?: number;
};
export type ReleaseManifestListQueryResult = {
  releaseManifestList: ReleaseManifestList | null;
};
export const releaseManifestListQuery: EngineReadDocument<
  ReleaseManifestListQueryVars,
  ReleaseManifestListQueryResult
> = {
  name: "releaseManifestList",
  document: `query ReleaseManifestListQuery($status: String, $pageNumber: Int, $limit: Int) {
  releaseManifestList(status: $status, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    releaseManifestList {
      partitionKey
      manifestUuid
      siteUuid
      targetUuid
      title
      status
      manifestHash
      itemCount
      frozenBy
      frozenAt
      revision
      createdBy
      createdAt
      updatedBy
      updatedAt
    }
  }
}`,
};

export type ReleaseItemsByManifestQueryVars = {
  manifestUuid: string;
  pageNumber?: number;
  limit?: number;
};
export type ReleaseItemsByManifestQueryResult = {
  releaseItemsByManifest: ReleaseItemList | null;
};
export const releaseItemsByManifestQuery: EngineReadDocument<
  ReleaseItemsByManifestQueryVars,
  ReleaseItemsByManifestQueryResult
> = {
  name: "releaseItemsByManifest",
  document: `query ReleaseItemsByManifestQuery($manifestUuid: ID!, $pageNumber: Int, $limit: Int) {
  releaseItemsByManifest(manifestUuid: $manifestUuid, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    releaseItemList {
      partitionKey
      itemUuid
      manifestUuid
      itemIndex
      itemType
      subjectUuid
      subjectHash
      exactVersion
      revision
      createdBy
      createdAt
      updatedBy
      updatedAt
    }
  }
}`,
};

export type DeployRunsByManifestQueryVars = {
  manifestUuid: string;
  pageNumber?: number;
  limit?: number;
};
export type DeployRunsByManifestQueryResult = {
  deployRunsByManifest: DeployRunList | null;
};
export const deployRunsByManifestQuery: EngineReadDocument<
  DeployRunsByManifestQueryVars,
  DeployRunsByManifestQueryResult
> = {
  name: "deployRunsByManifest",
  document: `query DeployRunsByManifestQuery($manifestUuid: ID!, $pageNumber: Int, $limit: Int) {
  deployRunsByManifest(manifestUuid: $manifestUuid, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    deployRunList {
      partitionKey
      deployRunUuid
      manifestUuid
      siteUuid
      targetUuid
      manifestHash
      status
      outcome
      evidence
      fenceToken
      fenceTokenHash
      leaseSeconds
      leaseExpiresAt
      startedBy
      startedAt
      completedAt
      revision
      createdBy
      createdAt
      updatedBy
      updatedAt
    }
  }
}`,
};



export type TranslationPolicyVersionQueryVars = { siteUuid: string };
export type TranslationPolicyVersionQueryResult = {
  translationPolicyForSite: TranslationPolicyVersion | null;
};
export const translationPolicyForSiteQuery: EngineReadDocument<
  TranslationPolicyVersionQueryVars,
  TranslationPolicyVersionQueryResult
> = {
  name: "translationPolicyForSite",
  document: `query TranslationPolicyForSiteQuery($siteUuid: String!) {
  translationPolicyForSite(siteUuid: $siteUuid) {
    partitionKey
    policyUuid
    siteUuid
    version
    requiredLocales
    optionalLocales
    staleAfterHours
    status
    supersededByUuid
    requiredLocaleCount
    optionalLocaleCount
    hasRequiredLocales
    revision
    createdBy
    createdAt
    updatedBy
    updatedAt
  }
}`,
};

export type ArtifactsQueryVars = {
  siteUuid?: string;
  kind?: string;
  pageNumber?: number;
  limit?: number;
};
export type ArtifactsQueryResult = { artifactList: ArtifactList | null };
export const artifactListQuery: EngineReadDocument<ArtifactsQueryVars, ArtifactsQueryResult> = {
  name: "artifactList",
  document: `query ArtifactListQuery($siteUuid: String, $kind: String, $pageNumber: Int, $limit: Int) {
  artifactList(siteUuid: $siteUuid, kind: $kind, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    artifactList {
      partitionKey
      artifactUuid
      siteUuid
      kind
      locale
      generatedFromPolicyUuid
      generatedFromContentVersionUuids
      contentHash
      content
      revision
      createdBy
      createdAt
      updatedBy
      updatedAt
    }
  }
}`,
};

export type AnalyticsConnectionsQueryVars = {
  siteUuid?: string;
  pageNumber?: number;
  limit?: number;
};
export type AnalyticsConnectionsQueryResult = {
  analyticsConnectionList: AnalyticsConnectionList | null;
};
export const analyticsConnectionListQuery: EngineReadDocument<
  AnalyticsConnectionsQueryVars,
  AnalyticsConnectionsQueryResult
> = {
  name: "analyticsConnectionList",
  document: `query AnalyticsConnectionListQuery($siteUuid: String, $pageNumber: Int, $limit: Int) {
  analyticsConnectionList(siteUuid: $siteUuid, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    analyticsConnectionList {
      partitionKey
      connectionUuid
      siteUuid
      source
      propertyRef
      credentialRef
      mappingNotes
      duplicateWindowHours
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

export type MetricsSnapshotsQueryVars = {
  siteUuid?: string;
  source?: string;
  pageNumber?: number;
  limit?: number;
};
export type MetricsSnapshotsQueryResult = { metricsSnapshotList: MetricsSnapshotList | null };
export const metricsSnapshotListQuery: EngineReadDocument<
  MetricsSnapshotsQueryVars,
  MetricsSnapshotsQueryResult
> = {
  name: "metricsSnapshotList",
  document: `query MetricsSnapshotListQuery($siteUuid: String, $source: String, $pageNumber: Int, $limit: Int) {
  metricsSnapshotList(siteUuid: $siteUuid, source: $source, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    metricsSnapshotList {
      partitionKey
      snapshotUuid
      siteUuid
      analyticsConnectionUuid
      source
      windowStart
      windowEnd
      timezone
      data
      complete
      missingSources
      snapshotHash
      revision
      createdBy
      createdAt
      updatedBy
      updatedAt
    }
  }
}`,
};
export type GeoObservationsQueryVars = {
  siteUuid?: string;
  status?: string;
  pageNumber?: number;
  limit?: number;
};
export type GeoObservationsQueryResult = { geoObservationList: GEOObservationList | null };
export const geoObservationListQuery: EngineReadDocument<
  GeoObservationsQueryVars,
  GeoObservationsQueryResult
> = {
  name: "geoObservationList",
  document: `query GeoObservationListQuery($siteUuid: String, $status: String, $pageNumber: Int, $limit: Int) {
  geoObservationList(siteUuid: $siteUuid, status: $status, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    geoObservationList {
      observationHash
      partitionKey
      observationUuid
      siteUuid
      queryCohort
      locale
      surface
      status
      observedAt
      citationRefs
      evidenceNotes
      revision
      createdBy
      createdAt
      updatedBy
      updatedAt
    }
  }
}`,
};

export type ContentInsightsQueryVars = {
  siteUuid?: string;
  pageNumber?: number;
  limit?: number;
};
export type ContentInsightsQueryResult = { contentInsightList: ContentInsightList | null };
export const contentInsightListQuery: EngineReadDocument<
  ContentInsightsQueryVars,
  ContentInsightsQueryResult
> = {
  name: "contentInsightList",
  document: `query ContentInsightListQuery($siteUuid: String, $pageNumber: Int, $limit: Int) {
  contentInsightList(siteUuid: $siteUuid, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    contentInsightList {
      partitionKey
      insightUuid
      siteUuid
      hypothesis
      baselineWindowStart
      baselineWindowEnd
      comparisonWindowStart
      comparisonWindowEnd
      baselineContentVersionUuid
      confounderNotes
      revision
      createdBy
      createdAt
      updatedBy
      updatedAt
    }
  }
}`,
};

export interface InsightEvidence {
  partitionKey: string | null;
  insightUuid: string | null;
  /** Engine-recorded kind: "metrics_snapshot" or "geo_observation". */
  evidenceType: string | null;
  /** Uuid of the referenced metrics_snapshot or geo_observation row. */
  evidenceUuid: string | null;
}

export type InsightEvidenceForInsightQueryVars = {
  insightUuid: string;
  pageNumber?: number;
  limit?: number;
};
export type InsightEvidenceForInsightQueryResult = {
  insightEvidenceForInsight: InsightEvidence[] | null;
};
export const insightEvidenceForInsightQuery: EngineReadDocument<
  InsightEvidenceForInsightQueryVars,
  InsightEvidenceForInsightQueryResult
> = {
  name: "insightEvidenceForInsight",
  document: `query InsightEvidenceForInsightQuery($insightUuid: ID!, $pageNumber: Int, $limit: Int) {
  insightEvidenceForInsight(insightUuid: $insightUuid, pageNumber: $pageNumber, limit: $limit) {
    partitionKey
    insightUuid
    evidenceType
    evidenceUuid
  }
}`,
};

export type EnhancementProposalsQueryVars = {
  siteUuid?: string;
  status?: string;
  pageNumber?: number;
  limit?: number;
};
export type EnhancementProposalsQueryResult = {
  enhancementProposalList: EnhancementProposalList | null;
};
export const enhancementProposalListQuery: EngineReadDocument<
  EnhancementProposalsQueryVars,
  EnhancementProposalsQueryResult
> = {
  name: "enhancementProposalList",
  document: `query EnhancementProposalListQuery($siteUuid: String, $status: String, $pageNumber: Int, $limit: Int) {
  enhancementProposalList(siteUuid: $siteUuid, status: $status, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    enhancementProposalList {
      partitionKey
      proposalUuid
      siteUuid
      insightUuid
      baselineContentVersionUuid
      targetContentVersionUuid
      proposedText
      limitations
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

export type GithubRepositoriesQueryVars = {
  siteUuid?: string;
  pageNumber?: number;
  limit?: number;
};
export type GithubRepositoriesQueryResult = { githubRepositoryList: GithubRepositoryList | null };
export const githubRepositoryListQuery: EngineReadDocument<
  GithubRepositoriesQueryVars,
  GithubRepositoriesQueryResult
> = {
  name: "githubRepositoryList",
  document: `query GithubRepositoryListQuery($siteUuid: String, $pageNumber: Int, $limit: Int) {
  githubRepositoryList(siteUuid: $siteUuid, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    githubRepositoryList {
      partitionKey
      repositoryUuid
      siteUuid
      repoOwner
      repoName
      mappingNotes
      duplicateWindowHours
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

export type DomainAssignmentsQueryVars = {
  siteUuid?: string;
  pageNumber?: number;
  limit?: number;
};
export type DomainAssignmentsQueryResult = {
  domainAssignmentList: DomainAssignmentList | null;
};
export const domainAssignmentListQuery: EngineReadDocument<
  DomainAssignmentsQueryVars,
  DomainAssignmentsQueryResult
> = {
  name: "domainAssignmentList",
  document: `query DomainAssignmentListQuery($siteUuid: String, $pageNumber: Int, $limit: Int) {
  domainAssignmentList(siteUuid: $siteUuid, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    domainAssignmentList {
      partitionKey
      assignmentUuid
      siteUuid
      domain
      provider
      mappingNotes
      duplicateWindowHours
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


export type SocialPostDraftsQueryVars = {
  siteUuid?: string;
  pageNumber?: number;
  limit?: number;
};
export type SocialPostDraftsQueryResult = {
  socialPostDraftsBySite: SocialPostDraftList | null;
};
export const socialPostDraftsBySiteQuery: EngineReadDocument<
  SocialPostDraftsQueryVars,
  SocialPostDraftsQueryResult
> = {
  name: "socialPostDraftsBySite",
  document: `query SocialPostDraftsBySiteQuery($siteUuid: String, $pageNumber: Int, $limit: Int) {
  socialPostDraftsBySite(siteUuid: $siteUuid, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    socialPostDraftList {
      partitionKey
      draftUuid
      siteUuid
      tenantUuid
      platform
      body
      mediaRefs
      linkMetadata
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

export type SocialPostVersionsByDraftQueryVars = {
  draftUuid: string;
  pageNumber?: number;
  limit?: number;
};
export type SocialPostVersionsByDraftQueryResult = {
  socialPostVersionsByDraft: SocialPostVersionList | null;
};
export const socialPostVersionsByDraftQuery: EngineReadDocument<
  SocialPostVersionsByDraftQueryVars,
  SocialPostVersionsByDraftQueryResult
> = {
  name: "socialPostVersionsByDraft",
  document: `query SocialPostVersionsByDraftQuery($draftUuid: ID!, $pageNumber: Int, $limit: Int) {
  socialPostVersionsByDraft(draftUuid: $draftUuid, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    socialPostVersionList {
      partitionKey
      versionUuid
      draftUuid
      siteUuid
      tenantUuid
      platform
      body
      mediaRefs
      linkMetadata
      postHash
      revision
      createdBy
      createdAt
      updatedBy
      updatedAt
    }
  }
}`,
};

export type SocialPublicationsByVersionQueryVars = {
  versionUuid: string;
  pageNumber?: number;
  limit?: number;
};
export type SocialPublicationsByVersionQueryResult = {
  socialPublicationsByVersion: SocialPublicationList | null;
};
export const socialPublicationsByVersionQuery: EngineReadDocument<
  SocialPublicationsByVersionQueryVars,
  SocialPublicationsByVersionQueryResult
> = {
  name: "socialPublicationsByVersion",
  document: `query SocialPublicationsByVersionQuery($versionUuid: ID!, $pageNumber: Int, $limit: Int) {
  socialPublicationsByVersion(versionUuid: $versionUuid, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    socialPublicationList {
      partitionKey
      publicationUuid
      versionUuid
      draftUuid
      siteUuid
      destination
      platform
      postHash
      status
      outcome
      providerRefs
      observationEvidence
      fenceToken
      fenceTokenHash
      reconciliation
      leaseSeconds
      leaseExpiresAt
      startedBy
      completedAt
      revision
      createdBy
      createdAt
      updatedBy
      updatedAt
    }
  }
}`,
};

export type SocialAccountsBySiteQueryVars = {
  siteUuid?: string;
  pageNumber?: number;
  limit?: number;
};
export type SocialAccountsBySiteQueryResult = {
  socialAccountsBySite: SocialAccountConnectionList | null;
};
export const socialAccountsBySiteQuery: EngineReadDocument<
  SocialAccountsBySiteQueryVars,
  SocialAccountsBySiteQueryResult
> = {
  name: "socialAccountsBySite",
  document: `query SocialAccountsBySiteQuery($siteUuid: String, $pageNumber: Int, $limit: Int) {
  socialAccountsBySite(siteUuid: $siteUuid, pageNumber: $pageNumber, limit: $limit) {
    pageSize
    pageNumber
    total
    socialAccountConnectionList {
      partitionKey
      connectionUuid
      siteUuid
      tenantUuid
      platform
      accountHandle
      credentialRef
      mappingNotes
      status
      linkedBy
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
  releaseManifestQuery,
  releaseManifestListQuery,
  releaseItemsByManifestQuery,
  deployRunsByManifestQuery,
  translationPolicyForSiteQuery,
  artifactListQuery,
  analyticsConnectionListQuery,
  metricsSnapshotListQuery,
  geoObservationListQuery,
  contentInsightListQuery,
  insightEvidenceForInsightQuery,
  enhancementProposalListQuery,
  githubRepositoryListQuery,
  domainAssignmentListQuery,
  socialPostDraftsBySiteQuery,
  socialPostVersionsByDraftQuery,
  socialPublicationsByVersionQuery,
  socialAccountsBySiteQuery,
];

export type CreateTenantMutationVars = {
  tenantName: string;
  /** A name for where the tenant's HMAC key is kept; never the key itself. */
  hmacSecretRef: string;
  status?: string;
};
export type CreateTenantMutationResult = {
  createTenant: {
    tenant: {
      partitionKey: string | null;
      tenantUuid: string | null;
      tenantName: string | null;
      status: string | null;
    } | null;
    replayed: boolean | null;
    error: { code: string | null; message: string | null } | null;
  } | null;
};
export const createTenantMutation: EngineReadDocument<CreateTenantMutationVars, CreateTenantMutationResult> = {
  name: "createTenant",
  document: `mutation CreateTenant($tenantName: String!, $hmacSecretRef: String!, $status: String) {
  createTenant(tenantName: $tenantName, hmacSecretRef: $hmacSecretRef, status: $status) {
    tenant {
      partitionKey
      tenantUuid
      tenantName
      status
    }
    replayed
    error {
      code
      message
    }
  }
}`,
};

export type RecordContentDecisionMutationVars = {
  action: string;
  expectedRevision?: number;
  requestUuid: string;
  subjectHash: string;
};
export type RecordContentDecisionMutationResult = {
  recordContentDecision: {
    decisionRequest: {
      requestUuid: string | null;
      status: string | null;
      revision: number | null;
      resolvedDecisionUuid: string | null;
      updatedBy: string | null;
    } | null;
    decision: {
      decisionUuid: string | null;
      action: string | null;
      subjectHash: string | null;
      decidedBy: string | null;
    } | null;
    error: { code: string | null; message: string | null } | null;
  } | null;
};
/**
 * The decision authority is the gateway principal of the request, so the
 * document declares no `approvedBy` variable: the engine rejects a supplied
 * one (FORBIDDEN) and the workbench never sends it.
 */
export const recordContentDecisionMutation: EngineReadDocument<
  RecordContentDecisionMutationVars,
  RecordContentDecisionMutationResult
> = {
  name: "recordContentDecision",
  document: `mutation RecordContentDecision($action: String!, $expectedRevision: Int, $requestUuid: String!, $subjectHash: String!) {
  recordContentDecision(action: $action, expectedRevision: $expectedRevision, requestUuid: $requestUuid, subjectHash: $subjectHash) {
    decisionRequest {
      requestUuid
      status
      revision
      resolvedDecisionUuid
      updatedBy
    }
    decision {
      decisionUuid
      action
      subjectHash
      decidedBy
    }
    error {
      code
      message
    }
  }
}`,
};
