/**
 * Test fixtures — fictional, labeled engine read transport implementations
 * (plan §10: no fictional production data escapes into application code).
 *
 * The fixture transport backs tests only; it is the ONLY implementation of
 * the {@link EngineReadTransport} seam because the transport stays PENDING
 * in application code. Every value below is clearly fictional: site
 * `fictional.example`, fictional UUIDs, fictional engine timestamps. No
 * real PII is ever present.
 */

import type {
  AssistantConfigVersion,
  AssistantConfigVersionsQueryResult,
  ContentDocument,
  ContentDocumentListQueryResult,
  ContentDocumentQueryResult,
  ContentDocumentVersionsQueryResult,
  ContentVersion,
  DecisionRequest,
  DecisionRequestListQueryResult,
  DeployRun,
  DeployRunsByManifestQueryResult,
  LeadHandoff,
  LeadHandoffQueryResult,
  LeadHandoffListQueryResult,
  MarketingConnection,
  MarketingConnectionsQueryResult,
  PingResult,
  ReleaseItem,
  ReleaseItemsByManifestQueryResult,
  ReleaseManifest,
  ReleaseManifestListQueryResult,
  ReleaseManifestQueryResult,
  Site,
  SiteReadiness,
  SiteListQueryResult,
  SiteQueryResult,
  TranslationPolicyVersion,
  TranslationPolicyVersionQueryResult,
  Artifact,
  ArtifactsQueryResult,
  AnalyticsConnection,
  AnalyticsConnectionsQueryResult,
  MetricsSnapshot,
  MetricsSnapshotsQueryResult,
  GeoObservationsQueryResult,
  ContentInsightsQueryResult,
  InsightEvidenceForInsightQueryResult,
  InsightEvidence,
  EnhancementProposalsQueryResult,
  GithubRepositoriesQueryResult,
  DomainAssignmentsQueryResult,
  GEOObservation,
  ContentInsight,
  EnhancementProposal,
  GithubRepository,
  DomainAssignment,
  SocialAccountConnection,
  SocialAccountsBySiteQueryResult,
  SocialPostDraft,
  SocialPostDraftsQueryResult,
  SocialPostVersion,
  SocialPostVersionsByDraftQueryResult,
  SocialPublication,
  SocialPublicationsByVersionQueryResult,
} from "@/gql/documents";
import type {
  EnginePayloadError,
  EngineReadTransport,
  TransportResult,
} from "@/types/engine-transport";

export type FictionalEngineData = {
  site?: Site | null;
  siteError?: EnginePayloadError | null;
  siteReadiness?: SiteReadiness | null;
  assistantVersions?: AssistantConfigVersion[];
  assistantVersionsError?: EnginePayloadError | null;
  leads?: LeadHandoff[];
  leadsError?: EnginePayloadError | null;
  leadDetail?: LeadHandoff | null;
  connections?: MarketingConnection[];
  connectionsError?: EnginePayloadError | null;
  contentDocument?: ContentDocument | null;
  contentDocuments?: ContentDocument[];
  contentDocumentsError?: EnginePayloadError | null;
  contentVersions?: ContentVersion[];
  contentVersionsError?: EnginePayloadError | null;
  decisionRequests?: DecisionRequest[];
  decisionRequestsError?: EnginePayloadError | null;
  releaseManifest?: ReleaseManifest | null;
  releaseManifests?: ReleaseManifest[];
  releaseManifestsError?: EnginePayloadError | null;
  releaseItems?: ReleaseItem[];
  releaseItemsError?: EnginePayloadError | null;
  deployRuns?: DeployRun[];
  deployRunsError?: EnginePayloadError | null;
  translationPolicy?: TranslationPolicyVersion | null;
  translationPolicyError?: EnginePayloadError | null;
  artifacts?: Artifact[];
  artifactsError?: EnginePayloadError | null;
  analyticsConnections?: AnalyticsConnection[];
  analyticsConnectionsError?: EnginePayloadError | null;
  metricsSnapshots?: MetricsSnapshot[];
  metricsSnapshotsError?: EnginePayloadError | null;
  geoObservations?: GEOObservation[];
  geoObservationsError?: EnginePayloadError | null;
  contentInsights?: ContentInsight[];
  contentInsightsError?: EnginePayloadError | null;
  insightEvidenceRows?: InsightEvidence[];
  insightEvidenceError?: EnginePayloadError | null;
  enhancementProposals?: EnhancementProposal[];
  enhancementProposalsError?: EnginePayloadError | null;
  githubRepositories?: GithubRepository[];
  domainAssignments?: DomainAssignment[];
  githubRepositoriesError?: EnginePayloadError | null;
  domainAssignmentsError?: EnginePayloadError | null;
  socialDrafts?: SocialPostDraft[];
  socialDraftsError?: EnginePayloadError | null;
  socialVersions?: SocialPostVersion[];
  socialVersionsError?: EnginePayloadError | null;
  socialPublications?: SocialPublication[];
  socialPublicationsError?: EnginePayloadError | null;
  socialAccounts?: SocialAccountConnection[];
  socialAccountsError?: EnginePayloadError | null;
};

function result<R>(
  payload: R | null | undefined,
  error?: EnginePayloadError | null,
): TransportResult<R> {
  return { payload: payload ?? null, error: error ?? null };
}

/** Snapshot list frame common members; field lists are built per call. */
function frameMembers(total: number): {
  pageSize: number | null;
  pageNumber: number | null;
  total: number | null;
} {
  return { pageSize: null, pageNumber: null, total };
}

/** A transport whose every call rejects: the not-available trigger source. */
export class ThrowingEngineTransport implements EngineReadTransport {
  async ping(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readTranslationPolicyForSite(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readArtifactList(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readAnalyticsConnectionList(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readMetricsSnapshotList(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readGeoObservationList(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readContentInsightList(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readInsightEvidenceForInsight(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readEnhancementProposalList(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readGithubRepositoryList(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readDomainAssignmentList(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readSocialPostDrafts(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readSocialPostVersions(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readSocialPublications(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readSocialAccounts(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readSiteReadiness(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readSite(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readSiteList(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readAssistantConfigVersions(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readMarketingConnections(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readLeadHandoff(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readStateTransitions(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readContentDocument(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readContentDocumentList(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readContentDocumentVersions(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readDecisionRequestList(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readLeadHandoffList(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readReleaseManifest(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readReleaseManifestList(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readReleaseItemsByManifest(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
  async readDeployRunsByManifest(): Promise<never> {
    throw new Error("Fictional transport offline: no network path exists in tests.");
  }
}

/** Fixture read transport over fictional data; tests construct it per case. */
export class FixtureEngineTransport implements EngineReadTransport {
  private readonly data: FictionalEngineData;

  constructor(data: FictionalEngineData = {}) {
    this.data = data;
  }

  async ping(): Promise<TransportResult<PingResult>> {
    return result({ ping: "fictional-engine" });
  }
  async readSiteReadiness(): Promise<TransportResult<{ siteReadiness: SiteReadiness | null }>> {
    return result(
      this.data.siteReadiness === undefined ? null : { siteReadiness: this.data.siteReadiness },
    );
  }
  async readSite(): Promise<TransportResult<SiteQueryResult>> {
    // Missing site data means the fixture provides no opinion: a null
    // payload with no error, which the server seam classifies as empty.
    return result(
      this.data.site === undefined ? null : { site: this.data.site },
      this.data.siteError,
    );
  }
  async readSiteList(): Promise<TransportResult<SiteListQueryResult>> {
    throw new Error("Fictional fixture: siteList is not used by W-01 reads.");
  }
  async readAssistantConfigVersions(): Promise<TransportResult<AssistantConfigVersionsQueryResult>> {
    const rows = this.data.assistantVersions;
    return result(
      rows === undefined
        ? null
        : {
            assistantConfigVersionsBySite: {
              ...frameMembers(rows.length),
              assistantConfigVersionList: rows,
            },
          },
      this.data.assistantVersionsError,
    );
  }
  async readMarketingConnections(): Promise<TransportResult<MarketingConnectionsQueryResult>> {
    const rows = this.data.connections;
    return result(
      rows === undefined
        ? null
        : {
            marketingConnectionsBySite: {
              ...frameMembers(rows.length),
              marketingConnectionList: rows,
            },
          },
      this.data.connectionsError,
    );
  }
  async readLeadHandoff(): Promise<TransportResult<LeadHandoffQueryResult>> {
    return result(
      this.data.leadDetail === undefined ? null : { leadHandoff: this.data.leadDetail },
    );
  }
  async readLeadHandoffList(): Promise<TransportResult<LeadHandoffListQueryResult>> {
    const rows = this.data.leads;
    return result(
      rows === undefined
        ? null
        : { leadHandoffList: { ...frameMembers(rows.length), leadHandoffList: rows } },
      this.data.leadsError,
    );
  }
  async readStateTransitions(): Promise<never> {
    throw new Error("Fictional fixture: stateTransitionsBySubject is not used by W-01 reads.");
  }
  async readContentDocument(): Promise<TransportResult<ContentDocumentQueryResult>> {
    return result(
      this.data.contentDocument === undefined
        ? null
        : { contentDocument: this.data.contentDocument },
    );
  }
  async readContentDocumentList(): Promise<TransportResult<ContentDocumentListQueryResult>> {
    const rows = this.data.contentDocuments;
    return result(
      rows === undefined
        ? null
        : { contentDocumentList: { ...frameMembers(rows.length), contentDocumentList: rows } },
      this.data.contentDocumentsError,
    );
  }
  async readContentDocumentVersions(): Promise<TransportResult<ContentDocumentVersionsQueryResult>> {
    const rows = this.data.contentVersions;
    return result(
      rows === undefined
        ? null
        : {
            contentDocumentVersionsByDocument: {
              ...frameMembers(rows.length),
              contentVersionList: rows,
            },
          },
      this.data.contentVersionsError,
    );
  }
  async readDecisionRequestList(): Promise<TransportResult<DecisionRequestListQueryResult>> {
    const rows = this.data.decisionRequests;
    return result(
      rows === undefined
        ? null
        : { decisionRequestList: { ...frameMembers(rows.length), decisionRequestList: rows } },
      this.data.decisionRequestsError,
    );
  }
  async readReleaseManifest(): Promise<TransportResult<ReleaseManifestQueryResult>> {
    return result(
      this.data.releaseManifest === undefined
        ? null
        : { releaseManifest: this.data.releaseManifest },
    );
  }
  async readReleaseManifestList(): Promise<TransportResult<ReleaseManifestListQueryResult>> {
    const rows = this.data.releaseManifests;
    return result(
      rows === undefined
        ? null
        : { releaseManifestList: { ...frameMembers(rows.length), releaseManifestList: rows } },
      this.data.releaseManifestsError,
    );
  }
  async readReleaseItemsByManifest(): Promise<TransportResult<ReleaseItemsByManifestQueryResult>> {
    const rows = this.data.releaseItems;
    return result(
      rows === undefined
        ? null
        : { releaseItemsByManifest: { ...frameMembers(rows.length), releaseItemList: rows } },
      this.data.releaseItemsError,
    );
  }
  async readDeployRunsByManifest(): Promise<TransportResult<DeployRunsByManifestQueryResult>> {
    const rows = this.data.deployRuns;
    return result(
      rows === undefined
        ? null
        : { deployRunsByManifest: { ...frameMembers(rows.length), deployRunList: rows } },
      this.data.deployRunsError,
    );
  }
  async readTranslationPolicyForSite(): Promise<TransportResult<TranslationPolicyVersionQueryResult>> {
    return result(
      this.data.translationPolicy === undefined
        ? null
        : { translationPolicyForSite: this.data.translationPolicy },
      this.data.translationPolicyError,
    );
  }
  async readArtifactList(): Promise<TransportResult<ArtifactsQueryResult>> {
    const rows = this.data.artifacts;
    return result(
      rows === undefined
        ? null
        : { artifactList: { ...frameMembers(rows.length), artifactList: rows } },
      this.data.artifactsError,
    );
  }
  async readAnalyticsConnectionList(): Promise<TransportResult<AnalyticsConnectionsQueryResult>> {
    const rows = this.data.analyticsConnections;
    return result(
      rows === undefined
        ? null
        : {
            analyticsConnectionList: {
              ...frameMembers(rows.length),
              analyticsConnectionList: rows,
            },
          },
      this.data.analyticsConnectionsError,
    );
  }
  async readMetricsSnapshotList(): Promise<TransportResult<MetricsSnapshotsQueryResult>> {
    const rows = this.data.metricsSnapshots;
    return result(
      rows === undefined
        ? null
        : { metricsSnapshotList: { ...frameMembers(rows.length), metricsSnapshotList: rows } },
      this.data.metricsSnapshotsError,
    );
  }
  async readGeoObservationList(): Promise<TransportResult<GeoObservationsQueryResult>> {
    const rows = this.data.geoObservations;
    return result(
      rows === undefined
        ? null
        : { geoObservationList: { ...frameMembers(rows.length), geoObservationList: rows } },
      this.data.geoObservationsError,
    );
  }
  async readContentInsightList(): Promise<TransportResult<ContentInsightsQueryResult>> {
    const rows = this.data.contentInsights;
    return result(
      rows === undefined
        ? null
        : { contentInsightList: { ...frameMembers(rows.length), contentInsightList: rows } },
      this.data.contentInsightsError,
    );
  }
  async readInsightEvidenceForInsight(): Promise<TransportResult<InsightEvidenceForInsightQueryResult>> {
    const rows = this.data.insightEvidenceRows;
    return result(
      rows === undefined
        ? null
        : { insightEvidenceForInsight: rows },
      this.data.insightEvidenceError,
    );
  }
  async readEnhancementProposalList(): Promise<TransportResult<EnhancementProposalsQueryResult>> {
    const rows = this.data.enhancementProposals;
    return result(
      rows === undefined
        ? null
        : {
            enhancementProposalList: {
              ...frameMembers(rows.length),
              enhancementProposalList: rows,
            },
          },
      this.data.enhancementProposalsError,
    );
  }
  async readGithubRepositoryList(): Promise<TransportResult<GithubRepositoriesQueryResult>> {
    const rows = this.data.githubRepositories;
    return result(
      rows === undefined
        ? null
        : { githubRepositoryList: { ...frameMembers(rows.length), githubRepositoryList: rows } },
      this.data.githubRepositoriesError,
    );
  }
  async readDomainAssignmentList(): Promise<TransportResult<DomainAssignmentsQueryResult>> {
    const rows = this.data.domainAssignments;
    return result(
      rows === undefined
        ? null
        : { domainAssignmentList: { ...frameMembers(rows.length), domainAssignmentList: rows } },
      this.data.domainAssignmentsError,
    );
  }
  async readSocialPostDrafts(): Promise<TransportResult<SocialPostDraftsQueryResult>> {
    const rows = this.data.socialDrafts;
    return result(
      rows === undefined
        ? null
        : { socialPostDraftsBySite: { ...frameMembers(rows.length), socialPostDraftList: rows } },
      this.data.socialDraftsError,
    );
  }
  async readSocialPostVersions(): Promise<TransportResult<SocialPostVersionsByDraftQueryResult>> {
    const rows = this.data.socialVersions;
    return result(
      rows === undefined
        ? null
        : {
            socialPostVersionsByDraft: {
              ...frameMembers(rows.length),
              socialPostVersionList: rows,
            },
          },
      this.data.socialVersionsError,
    );
  }
  async readSocialPublications(): Promise<TransportResult<SocialPublicationsByVersionQueryResult>> {
    const rows = this.data.socialPublications;
    return result(
      rows === undefined
        ? null
        : {
            socialPublicationsByVersion: {
              ...frameMembers(rows.length),
              socialPublicationList: rows,
            },
          },
      this.data.socialPublicationsError,
    );
  }
  async readSocialAccounts(): Promise<TransportResult<SocialAccountsBySiteQueryResult>> {
    const rows = this.data.socialAccounts;
    return result(
      rows === undefined
        ? null
        : {
            socialAccountsBySite: {
              ...frameMembers(rows.length),
              socialAccountConnectionList: rows,
            },
          },
      this.data.socialAccountsError,
    );
  }
}

// ---- Fictional records (all values fictional; no PII) ---------------------

export const FICTIONAL_SITE: Site = {
  partitionKey: "partition-fictional",
  tenantUuid: "tenant-fictional-0001",
  siteUuid: "site-fictional-0001",
  origin: "https://fictional.example",
  allowedLocales: ["en", "de"],
  sourceLocale: "en",
  authorityMode: "lead-first",
  activeConfigVersionUuid: "config-fictional-0002",
  revision: 7,
  createdBy: "operator-fictional",
  createdAt: "2026-12-01T10:00:00Z",
  updatedBy: "operator-fictional",
  updatedAt: "2026-12-08T10:00:00Z",
  activeAssistantConfigVersion: JSON.stringify({ note: "fictional active config pointer" }),
};

export const FICTIONAL_READY_READINESS: SiteReadiness = {
  siteId: "site-fictional-0001",
  configVersionState: "approved",
  marketingConnectionState: "verified",
  intakeCertified: true,
  openGates: [],
  expiredSessions: 0,
  pendingReconciliations: 0,
  openMonitoringEvents: 0,
  recentFailedAttempts: 0,
};

export const FICTIONAL_OPEN_GATES = [
  "durable local-only intake certification",
  "restricted inbox certification",
];

export const FICTIONAL_NOT_READY_READINESS: SiteReadiness = {
  siteId: "site-fictional-0001",
  configVersionState: "approved",
  marketingConnectionState: "unverified",
  intakeCertified: false,
  openGates: FICTIONAL_OPEN_GATES,
  expiredSessions: 2,
  pendingReconciliations: 1,
  openMonitoringEvents: 1,
  recentFailedAttempts: 0,
};

export const FICTIONAL_APPROVED_CONFIG_VERSION: AssistantConfigVersion = {
  partitionKey: "partition-fictional",
  configVersionUuid: "config-fictional-0002",
  siteUuid: "site-fictional-0001",
  versionNo: 3,
  status: "approved",
  knowledgeScope: JSON.stringify({ approved: true, topics: ["fictional product Q&A"] }),
  allowedLeadFields: ["given_name", "email"],
  allowedTools: [],
  disclosure: JSON.stringify({
    text: "Fictional AI disclosure: this assistant is automated.",
  }),
  consentPolicyVersion: "consent-policy-fictional-3",
  modelProvider: "fictional-model-provider",
  modelName: "fictional-chat-1",
  modelTermsVersion: "terms-fictional-2",
  sessionExpiryPolicy: JSON.stringify({ idleSeconds: 900, fictional: true }),
  approvedAt: "2026-12-05T09:00:00Z",
  approvedBy: "reviewer-fictional",
  revision: 4,
  createdBy: "operator-fictional",
  createdAt: "2026-12-04T09:00:00Z",
  updatedBy: "reviewer-fictional",
  updatedAt: "2026-12-05T09:00:00Z",
};

export const FICTIONAL_LEAD_HANDOFFS: LeadHandoff[] = [
  {
    partitionKey: "partition-fictional",
    handoffUuid: "lead-fictional-0001",
    sessionUuid: "session-fictional-0001",
    siteUuid: "site-fictional-0001",
    marketingConnectionUuid: "connection-fictional-0001",
    submissionKey: "submission-key-fictional-0001",
    confirmedPayloadHmac: "hmac-value-fictional",
    consentPolicyVersion: "consent-policy-fictional-3",
    remoteReceiptReference: "receipt-fictional-0001",
    recoveryState: "receipted",
    revision: 2,
    createdBy: "visitor-session",
    createdAt: "2026-12-09T08:30:00Z",
    updatedBy: "receipt-writer",
    updatedAt: "2026-12-09T08:31:00Z",
  },
  {
    partitionKey: "partition-fictional",
    handoffUuid: "lead-fictional-0002",
    sessionUuid: "session-fictional-0002",
    siteUuid: "site-fictional-0001",
    marketingConnectionUuid: "connection-fictional-0001",
    submissionKey: "submission-key-fictional-0002",
    confirmedPayloadHmac: "hmac-value-fictional-2",
    consentPolicyVersion: "consent-policy-fictional-3",
    remoteReceiptReference: null,
    recoveryState: "awaiting-reconciliation",
    revision: 1,
    createdBy: "visitor-session",
    createdAt: "2026-12-09T09:15:00Z",
    updatedBy: "receipt-writer",
    updatedAt: "2026-12-09T09:15:00Z",
  },
];

export const FICTIONAL_MARKETING_CONNECTIONS: MarketingConnection[] = [
  {
    partitionKey: "partition-fictional",
    connectionUuid: "connection-fictional-0001",
    siteUuid: "site-fictional-0001",
    mappedEndpoint: "https://marketing.fictional.example/inbox",
    mappedPartition: "marketing-partition-fictional",
    contractVersion: "0.2.1",
    allowedOperations: ["read-inbox", "receipt"],
    readinessEvidence: JSON.stringify({
      verifiedAt: "2026-12-06T12:00:00Z",
      note: "fictional verification evidence",
    }),
    status: "verified",
    revision: 3,
    createdBy: "operator-fictional",
    createdAt: "2026-12-02T12:00:00Z",
    updatedBy: "operator-fictional",
    updatedAt: "2026-12-06T12:00:00Z",
  },
];

export const FICTIONAL_CONTENT_DOCUMENTS: ContentDocument[] = [
  {
    partitionKey: "partition-fictional",
    documentUuid: "document-fictional-0001",
    siteUuid: "site-fictional-0001",
    collectionUuid: "collection-fictional-0001",
    slug: "fictional-getting-started",
    title: "Fictional getting started",
    documentType: "page",
    source: "workbench",
    revision: 5,
    createdBy: "agent-fictional-runtime",
    createdAt: "2026-12-05T08:00:00Z",
    updatedBy: "agent-fictional-runtime",
    updatedAt: "2026-12-07T08:00:00Z",
  },
  {
    partitionKey: "partition-fictional",
    documentUuid: "document-fictional-0002",
    siteUuid: "site-fictional-0001",
    collectionUuid: "collection-fictional-0001",
    slug: "fictional-pricing",
    title: "Fictional pricing",
    documentType: "page",
    source: "site",
    revision: 2,
    createdBy: "operator-fictional",
    createdAt: "2026-12-06T09:00:00Z",
    updatedBy: "operator-fictional",
    updatedAt: "2026-12-06T09:30:00Z",
  },
];

export const FICTIONAL_CONTENT_VERSIONS: ContentVersion[] = [
  {
    partitionKey: "partition-fictional",
    versionUuid: "version-fictional-0001",
    siteUuid: "site-fictional-0001",
    documentUuid: "document-fictional-0001",
    localeContentUuid: "locale-content-fictional-0001",
    locale: "en",
    versionNo: 1,
    contentHash: "sha256-fictional-content-0001",
    content: JSON.stringify({ blocks: ["fictional draft paragraph"] }),
    sourceType: "workbench",
    sourceRef: "session-fictional-0001",
    sourceHash: "sha256-fictional-source-0001",
    revision: 1,
    createdBy: "agent-fictional-runtime",
    createdAt: "2026-12-05T08:10:00Z",
    updatedBy: "agent-fictional-runtime",
    updatedAt: "2026-12-05T08:10:00Z",
  },
  {
    partitionKey: "partition-fictional",
    versionUuid: "version-fictional-0002",
    siteUuid: "site-fictional-0001",
    documentUuid: "document-fictional-0001",
    localeContentUuid: "locale-content-fictional-0001",
    locale: "en",
    versionNo: 2,
    contentHash: "sha256-fictional-content-0002",
    content: JSON.stringify({ blocks: ["fictional published paragraph"] }),
    sourceType: "import",
    sourceRef: "commit-fictional-0002",
    sourceHash: "sha256-fictional-source-0002",
    revision: 2,
    createdBy: "import-writer-fictional",
    createdAt: "2026-12-07T08:00:00Z",
    updatedBy: "import-writer-fictional",
    updatedAt: "2026-12-07T08:00:00Z",
  },
];

export const FICTIONAL_DECISION_REQUESTS: DecisionRequest[] = [
  {
    partitionKey: "partition-fictional",
    requestUuid: "request-fictional-0001",
    siteUuid: "site-fictional-0001",
    subjectType: "localeContent",
    subjectUuid: "locale-content-fictional-0001",
    subjectHash: "sha256-fictional-subject-0001",
    requestType: "publish",
    requestedBy: "agent-fictional-runtime",
    status: "pending",
    resolvedDecisionUuid: null,
    revision: 1,
    createdBy: "agent-fictional-runtime",
    createdAt: "2026-12-08T10:00:00Z",
    updatedBy: "agent-fictional-runtime",
    updatedAt: "2026-12-08T10:00:00Z",
  },
  {
    partitionKey: "partition-fictional",
    requestUuid: "request-fictional-0002",
    siteUuid: "site-fictional-0001",
    subjectType: "localeContent",
    subjectUuid: "locale-content-fictional-0002",
    subjectHash: "sha256-fictional-subject-0002",
    requestType: "publish",
    requestedBy: "agent-fictional-runtime",
    status: "approved",
    resolvedDecisionUuid: "decision-fictional-0001",
    revision: 2,
    createdBy: "agent-fictional-runtime",
    createdAt: "2026-12-08T11:00:00Z",
    updatedBy: "approver-fictional",
    updatedAt: "2026-12-09T11:00:00Z",
  },
];
export const FICTIONAL_RELEASE_MANIFEST: ReleaseManifest = {
  partitionKey: "partition-fictional",
  manifestUuid: "manifest-fictional-0001",
  siteUuid: "site-fictional-0001",
  targetUuid: "target-fictional-0001",
  title: "fictional winter release",
  status: "frozen",
  manifestHash: "sha256-fictional-manifest-0001",
  itemCount: 2,
  frozenBy: "operator-fictional",
  frozenAt: "2026-12-09T09:00:00Z",
  revision: 1,
  createdBy: "operator-fictional",
  createdAt: "2026-12-09T09:00:00Z",
  updatedBy: "operator-fictional",
  updatedAt: "2026-12-09T09:00:00Z",
};

export const FICTIONAL_RELEASE_ITEMS: ReleaseItem[] = [
  {
    partitionKey: "partition-fictional",
    itemUuid: "release-item-fictional-0001",
    manifestUuid: "manifest-fictional-0001",
    itemIndex: 0,
    itemType: "content_version",
    subjectUuid: "version-fictional-0001",
    subjectHash: "sha256-fictional-content-0001",
    exactVersion: "2",
    revision: 1,
    createdBy: "operator-fictional",
    createdAt: "2026-12-09T09:00:00Z",
    updatedBy: "operator-fictional",
    updatedAt: "2026-12-09T09:00:00Z",
  },
  {
    partitionKey: "partition-fictional",
    itemUuid: "release-item-fictional-0002",
    manifestUuid: "manifest-fictional-0001",
    itemIndex: 1,
    itemType: "content_version",
    subjectUuid: "version-fictional-0002",
    subjectHash: "sha256-fictional-content-0002",
    exactVersion: "2",
    revision: 1,
    createdBy: "operator-fictional",
    createdAt: "2026-12-09T09:00:00Z",
    updatedBy: "operator-fictional",
    updatedAt: "2026-12-09T09:00:00Z",
  },
];

export const FICTIONAL_DEPLOY_RUNS: DeployRun[] = [
  {
    partitionKey: "partition-fictional",
    deployRunUuid: "deploy-run-fictional-0001",
    manifestUuid: "manifest-fictional-0001",
    siteUuid: "site-fictional-0001",
    targetUuid: "target-fictional-0001",
    manifestHash: "sha256-fictional-manifest-0001",
    status: "completed",
    outcome: "completed",
    evidence: JSON.stringify({ fictionalReceipt: "receipt-fictional-0001" }),
    fenceToken: null,
    fenceTokenHash: "sha256-fictional-fence-0001",
    leaseSeconds: 600,
    leaseExpiresAt: "2026-12-09T09:10:00Z",
    startedBy: "operator-fictional",
    startedAt: "2026-12-09T09:00:00Z",
    completedAt: "2026-12-09T09:04:00Z",
    revision: 3,
    createdBy: "operator-fictional",
    createdAt: "2026-12-09T09:00:00Z",
    updatedBy: "operator-fictional",
    updatedAt: "2026-12-09T09:04:00Z",
  },
  {
    partitionKey: "partition-fictional",
    deployRunUuid: "deploy-run-fictional-0002",
    manifestUuid: "manifest-fictional-0001",
    siteUuid: "site-fictional-0001",
    targetUuid: "target-fictional-0001",
    manifestHash: "sha256-fictional-manifest-0001",
    status: "running",
    outcome: null,
    evidence: null,
    fenceToken: null,
    fenceTokenHash: "sha256-fictional-fence-0002",
    leaseSeconds: 600,
    leaseExpiresAt: "2026-12-09T10:10:00Z",
    startedBy: "operator-fictional",
    startedAt: "2026-12-09T10:00:00Z",
    completedAt: null,
    revision: 1,
    createdBy: "operator-fictional",
    createdAt: "2026-12-09T10:00:00Z",
    updatedBy: "operator-fictional",
    updatedAt: "2026-12-09T10:00:00Z",
  },
  {
    partitionKey: "partition-fictional",
    deployRunUuid: "deploy-run-fictional-0003",
    manifestUuid: "manifest-fictional-0001",
    siteUuid: "site-fictional-0001",
    targetUuid: "target-fictional-0001",
    manifestHash: "sha256-fictional-manifest-0001",
    status: "pending_reconciliation",
    outcome: "unknown",
    evidence: null,
    fenceToken: null,
    fenceTokenHash: "sha256-fictional-fence-0003",
    leaseSeconds: 600,
    leaseExpiresAt: "2026-12-09T11:10:00Z",
    startedBy: "operator-fictional",
    startedAt: "2026-12-09T11:00:00Z",
    completedAt: null,
    revision: 2,
    createdBy: "operator-fictional",
    createdAt: "2026-12-09T11:00:00Z",
    updatedBy: "operator-fictional",
    updatedAt: "2026-12-09T11:12:00Z",
  },
];

export const FICTIONAL_TRANSLATION_POLICY: TranslationPolicyVersion = {
  partitionKey: "partition-fictional",
  policyUuid: "policy-fictional-0001",
  siteUuid: "site-fictional-0001",
  version: 3,
  requiredLocales: ["de-DE", "fr-FR"],
  optionalLocales: ["es-ES"],
  staleAfterHours: 72,
  status: "active",
  supersededByUuid: null,
  requiredLocaleCount: 2,
  optionalLocaleCount: 1,
  hasRequiredLocales: true,
  revision: 1,
  createdBy: "engine-fixture",
  createdAt: "2026-12-08T09:00:00Z",
  updatedBy: "engine-fixture",
  updatedAt: "2026-12-08T09:00:00Z",
};

export const FICTIONAL_ARTIFACTS: Artifact[] = [
  {
    partitionKey: "partition-fictional",
    artifactUuid: "artifact-fictional-0001",
    siteUuid: "site-fictional-0001",
    kind: "translated_html",
    locale: "de-DE",
    generatedFromPolicyUuid: "policy-fictional-0001",
    generatedFromContentVersionUuids: ["version-fictional-0001"],
    contentHash: "sha256-fictional-artifact-0001",
    content: null,
    revision: 1,
    createdBy: "engine-fixture",
    createdAt: "2026-12-08T10:00:00Z",
    updatedBy: "engine-fixture",
    updatedAt: "2026-12-08T10:00:00Z",
  },
  {
    partitionKey: "partition-fictional",
    artifactUuid: "artifact-fictional-0002",
    siteUuid: "site-fictional-0001",
    kind: "geo_summary",
    locale: "fr-FR",
    generatedFromPolicyUuid: "policy-fictional-0001",
    generatedFromContentVersionUuids: ["version-fictional-0002", "version-fictional-0003"],
    contentHash: "sha256-fictional-artifact-0002",
    content: null,
    revision: 1,
    createdBy: "engine-fixture",
    createdAt: "2026-12-08T10:05:00Z",
    updatedBy: "engine-fixture",
    updatedAt: "2026-12-08T10:05:00Z",
  },
];

export const FICTIONAL_ANALYTICS_CONNECTIONS: AnalyticsConnection[] = [
  {
    partitionKey: "partition-fictional",
    connectionUuid: "connection-fictional-0001",
    siteUuid: "site-fictional-0001",
    source: "ga4-fixture-source",
    propertyRef: "properties/fictional-property-0001",
    credentialRef: "credential-ref-fixture-0001",
    mappingNotes: '{"notes":"fictional fixture mapping notes"}',
    duplicateWindowHours: 48,
    status: "connected",
    revision: 1,
    createdBy: "engine-fixture",
    createdAt: "2026-12-08T11:00:00Z",
    updatedBy: "engine-fixture",
    updatedAt: "2026-12-08T11:00:00Z",
  },
  {
    partitionKey: "partition-fictional",
    connectionUuid: "connection-fictional-0002",
    siteUuid: "site-fictional-0001",
    source: "gsc-fixture-source",
    propertyRef: "properties/fictional-property-0002",
    credentialRef: null,
    mappingNotes: null,
    duplicateWindowHours: 24,
    status: "connected",
    revision: 1,
    createdBy: "engine-fixture",
    createdAt: "2026-12-08T11:05:00Z",
    updatedBy: "engine-fixture",
    updatedAt: "2026-12-08T11:05:00Z",
  },
];

export const FICTIONAL_METRICS_SNAPSHOTS: MetricsSnapshot[] = [
  {
    partitionKey: "partition-fictional",
    snapshotUuid: "snapshot-fictional-0001",
    siteUuid: "site-fictional-0001",
    analyticsConnectionUuid: "connection-fictional-0001",
    source: "ga4-fixture-source",
    windowStart: "2026-12-08T00:00:00Z",
    windowEnd: "2026-12-09T00:00:00Z",
    timezone: "Europe/Berlin",
    data: '{"pageviews":"fictional-fixture-12000"}',
    complete: false,
    missingSources: ["bing-fixture-source"],
    snapshotHash: "sha256-fictional-snapshot-0001",
    revision: 1,
    createdBy: "engine-fixture",
    createdAt: "2026-12-09T00:30:00Z",
    updatedBy: "engine-fixture",
    updatedAt: "2026-12-09T00:30:00Z",
  },
  {
    partitionKey: "partition-fictional",
    snapshotUuid: "snapshot-fictional-0002",
    siteUuid: "site-fictional-0001",
    analyticsConnectionUuid: "connection-fictional-0002",
    source: "gsc-fixture-source",
    windowStart: "2026-12-08T00:00:00Z",
    windowEnd: "2026-12-09T00:00:00Z",
    timezone: "Europe/Berlin",
    data: '{"impressions":"fictional-fixture-9000"}',
    complete: true,
    missingSources: [],
    snapshotHash: "sha256-fictional-snapshot-0002",
    revision: 1,
    createdBy: "engine-fixture",
    createdAt: "2026-12-09T00:35:00Z",
    updatedBy: "engine-fixture",
    updatedAt: "2026-12-09T00:35:00Z",
  },
];

export const FICTIONAL_GEO_OBSERVATIONS: GEOObservation[] = [
  {
    partitionKey: "partition-fictional",
    observationHash: "sha256-fictional-observation-0001",
    observationUuid: "observation-fictional-0001",
    siteUuid: "site-fictional-0001",
    queryCohort: "fictional-cohort-maintenance",
    locale: "en",
    surface: "help-center",
    status: "unavailable",
    observedAt: "2026-12-09T12:00:00Z",
    citationRefs: [],
    evidenceNotes: null,
    revision: 1,
    createdBy: "engine-fixture",
    createdAt: "2026-12-09T12:05:00Z",
    updatedBy: "engine-fixture",
    updatedAt: "2026-12-09T12:05:00Z",
  },
  {
    partitionKey: "partition-fictional",
    observationHash: "sha256-fictional-observation-0002",
    observationUuid: "observation-fictional-0002",
    siteUuid: "site-fictional-0001",
    queryCohort: "fictional-cohort-pricing",
    locale: "de",
    surface: "pricing-page",
    status: "cited",
    observedAt: "2026-12-09T13:00:00Z",
    citationRefs: ["citation-fictional-0001"],
    evidenceNotes: JSON.stringify({ note: "fictional observation evidence" }),
    revision: 1,
    createdBy: "engine-fixture",
    createdAt: "2026-12-09T13:05:00Z",
    updatedBy: "engine-fixture",
    updatedAt: "2026-12-09T13:05:00Z",
  },
];

export const FICTIONAL_CONTENT_INSIGHTS: ContentInsight[] = [
  {
    partitionKey: "partition-fictional",
    insightUuid: "insight-fictional-0001",
    siteUuid: "site-fictional-0001",
    hypothesis: "Fictional hypothesis: maintenance-window coverage shifts the cited answer mix",
    baselineWindowStart: "2026-11-25T00:00:00Z",
    baselineWindowEnd: "2026-12-02T00:00:00Z",
    comparisonWindowStart: "2026-12-02T00:00:00Z",
    comparisonWindowEnd: "2026-12-09T00:00:00Z",
    baselineContentVersionUuid: "version-fictional-0004",
    confounderNotes: JSON.stringify({
      fictional: true,
      paid: "fictional paid campaign ran in the comparison window",
      social: "fictional social ref spike is not attributable to page content",
    }),
    revision: 2,
    createdBy: "engine-fixture",
    createdAt: "2026-12-09T14:00:00Z",
    updatedBy: "engine-fixture",
    updatedAt: "2026-12-09T14:05:00Z",
  },
];

export const FICTIONAL_INSIGHT_EVIDENCE: InsightEvidence[] = [
  {
    partitionKey: "partition-fictional",
    insightUuid: "insight-fictional-0001",
    evidenceType: "metrics_snapshot",
    evidenceUuid: "snapshot-fictional-0001",
  },
  {
    partitionKey: "partition-fictional",
    insightUuid: "insight-fictional-0001",
    evidenceType: "geo_observation",
    evidenceUuid: "observation-fictional-0001",
  },
];

export const FICTIONAL_ENHANCEMENT_PROPOSALS: EnhancementProposal[] = [
  {
    partitionKey: "partition-fictional",
    proposalUuid: "proposal-fictional-0001",
    siteUuid: "site-fictional-0001",
    insightUuid: "insight-fictional-0001",
    baselineContentVersionUuid: "version-fictional-0004",
    targetContentVersionUuid: null,
    proposedText: "Fictional proposed text: surface the maintenance window on the help page",
    limitations: JSON.stringify({ fictional: true, note: "fictional limitation" }),
    status: "draft",
    revision: 1,
    createdBy: "agent-fictional",
    createdAt: "2026-12-09T15:00:00Z",
    updatedBy: "agent-fictional",
    updatedAt: "2026-12-09T15:00:00Z",
  },
];

export const FICTIONAL_SOCIAL_DRAFTS: SocialPostDraft[] = [
  {
    partitionKey: "partition-fictional",
    draftUuid: "draft-fictional-social-0001",
    siteUuid: "site-fictional-0001",
    tenantUuid: "tenant-fictional-0001",
    platform: "linkedin",
    body: "Fictional launch note: the winter release is live.",
    mediaRefs: ["media-fictional-0001", "media-fictional-0002"],
    linkMetadata: JSON.stringify({ url: "https://fictional.example/winter-release" }),
    status: "draft",
    revision: 2,
    createdBy: "agent-fictional-runtime",
    createdAt: "2026-12-09T08:00:00Z",
    updatedBy: "agent-fictional-runtime",
    updatedAt: "2026-12-09T08:05:00Z",
  },
];

export const FICTIONAL_SOCIAL_VERSIONS: SocialPostVersion[] = [
  {
    partitionKey: "partition-fictional",
    versionUuid: "version-fictional-social-0001",
    draftUuid: "draft-fictional-social-0001",
    siteUuid: "site-fictional-0001",
    tenantUuid: "tenant-fictional-0001",
    platform: "linkedin",
    body: "Fictional launch note: the winter release is live.",
    mediaRefs: ["media-fictional-0001", "media-fictional-0002"],
    linkMetadata: JSON.stringify({ url: "https://fictional.example/winter-release" }),
    postHash: "sha256-fictional-post-0001",
    revision: 1,
    createdBy: "agent-fictional-runtime",
    createdAt: "2026-12-09T08:10:00Z",
    updatedBy: "agent-fictional-runtime",
    updatedAt: "2026-12-09T08:10:00Z",
  },
];

export const FICTIONAL_SOCIAL_PUBLICATIONS: SocialPublication[] = [
  {
    partitionKey: "partition-fictional",
    publicationUuid: "publication-fictional-social-0001",
    versionUuid: "version-fictional-social-0001",
    draftUuid: "draft-fictional-social-0001",
    siteUuid: "site-fictional-0001",
    destination: "linkedin",
    platform: "linkedin",
    postHash: "sha256-fictional-post-0001",
    status: "posted",
    outcome: "posted",
    providerRefs: ["provider-post-fictional-0001"],
    observationEvidence: null,
    fenceToken: null,
    fenceTokenHash: "sha256-fictional-fence-0001",
    reconciliation: null,
    leaseSeconds: 120,
    leaseExpiresAt: "2026-12-09T08:14:00Z",
    startedBy: "worker-fictional-0001",
    completedAt: "2026-12-09T08:13:00Z",
    revision: 3,
    createdBy: "worker-fictional-0001",
    createdAt: "2026-12-09T08:12:00Z",
    updatedBy: "worker-fictional-0001",
    updatedAt: "2026-12-09T08:13:00Z",
  },
  {
    partitionKey: "partition-fictional",
    publicationUuid: "publication-fictional-social-0002",
    versionUuid: "version-fictional-social-0001",
    draftUuid: "draft-fictional-social-0001",
    siteUuid: "site-fictional-0001",
    destination: "bluesky",
    platform: "bluesky",
    postHash: "sha256-fictional-post-0001",
    status: "pending_reconciliation",
    outcome: "unknown",
    providerRefs: null,
    observationEvidence: JSON.stringify({
      observation: "fictional ambiguous provider response, kept verbatim",
    }),
    fenceToken: null,
    fenceTokenHash: "sha256-fictional-fence-0002",
    reconciliation: JSON.stringify({ fictional: true, note: "fictional reconciliation evidence" }),
    leaseSeconds: 120,
    leaseExpiresAt: "2026-12-09T08:14:00Z",
    startedBy: "worker-fictional-0001",
    completedAt: null,
    revision: 1,
    createdBy: "worker-fictional-0001",
    createdAt: "2026-12-09T08:12:00Z",
    updatedBy: "worker-fictional-0001",
    updatedAt: "2026-12-09T08:12:00Z",
  },
  {
    partitionKey: "partition-fictional",
    publicationUuid: "publication-fictional-social-0003",
    versionUuid: "version-fictional-social-0001",
    draftUuid: "draft-fictional-social-0001",
    siteUuid: "site-fictional-0001",
    destination: "x",
    platform: "x",
    postHash: "sha256-fictional-post-0001",
    status: "failed",
    outcome: "failed",
    providerRefs: null,
    observationEvidence: null,
    fenceToken: null,
    fenceTokenHash: "sha256-fictional-fence-0003",
    reconciliation: null,
    leaseSeconds: 120,
    leaseExpiresAt: "2026-12-09T08:14:00Z",
    startedBy: "worker-fictional-0001",
    completedAt: "2026-12-09T08:13:00Z",
    revision: 2,
    createdBy: "worker-fictional-0001",
    createdAt: "2026-12-09T08:12:00Z",
    updatedBy: "worker-fictional-0001",
    updatedAt: "2026-12-09T08:13:00Z",
  },
];

export const FICTIONAL_SOCIAL_ACCOUNTS: SocialAccountConnection[] = [
  {
    partitionKey: "partition-fictional",
    connectionUuid: "connection-fictional-social-0001",
    siteUuid: "site-fictional-0001",
    tenantUuid: "tenant-fictional-0001",
    platform: "linkedin",
    accountHandle: "@fictional-example",
    credentialRef: "vault-credential-fictional-0001",
    mappingNotes: null,
    status: "active",
    linkedBy: "operator-fictional",
    revision: 1,
    createdBy: "operator-fictional",
    createdAt: "2026-12-09T07:00:00Z",
    updatedBy: "operator-fictional",
    updatedAt: "2026-12-09T07:00:00Z",
  },
  {
    partitionKey: "partition-fictional",
    connectionUuid: "connection-fictional-social-0002",
    siteUuid: "site-fictional-0001",
    tenantUuid: "tenant-fictional-0001",
    platform: "mastodon",
    accountHandle: "@fictional-other",
    credentialRef: null,
    mappingNotes: null,
    status: "unlinked",
    linkedBy: "operator-fictional",
    revision: 1,
    createdBy: "operator-fictional",
    createdAt: "2026-12-09T07:05:00Z",
    updatedBy: "operator-fictional",
    updatedAt: "2026-12-09T07:05:00Z",
  },
];
