/**
 * L1 — the engine read transport seam. PENDING.
 *
 * The engine REST/GraphQL read surface is pinned (snapshot v0.7, engine
 * commit b88d40db, mirrored in src/gql/engine-schema.graphql), but no
 * dispatch transport is wired in this phase: the seam exists as a port and
 * dispatch design lands:
 *
 *  - no production code may pass an `EngineReadTransport` value other than
 *    one built in a test,
 *  - the transport may never be constructed from environment state, URLs or
 *    credentials in application code.
 *
 * Structured errors arrive payload-level as data.<field>.error
 * { code message } per the pinned error contract (GW-C5; kickoff §4.5
 * item 5), so every op returns the payload and the payload-level error
 * side by side instead of throwing on structured engine errors.
 */

import type {
  AssistantConfigVersionsQueryResult,
  AssistantConfigVersionsQueryVars,
  LeadHandoffListQueryResult,
  LeadHandoffListQueryVars,
  LeadHandoffQueryResult,
  LeadHandoffQueryVars,
  MarketingConnectionsQueryResult,
  MarketingConnectionsQueryVars,
  PingResult,
  SiteListQueryResult,
  SiteListQueryVars,
  SiteQueryResult,
  SiteQueryVars,
  SiteReadinessQueryResult,
  SiteReadinessQueryVars,
  StateTransitionsQueryResult,
  StateTransitionsQueryVars,
  ContentDocumentListQueryResult,
  ContentDocumentListQueryVars,
  ContentDocumentQueryResult,
  ContentDocumentQueryVars,
  ContentDocumentVersionsQueryResult,
  ContentDocumentVersionsQueryVars,
  DecisionRequestListQueryResult,
  DecisionRequestListQueryVars,
  ReleaseManifestQueryResult,
  ReleaseManifestQueryVars,
  ReleaseManifestListQueryResult,
  ReleaseManifestListQueryVars,
  ReleaseItemsByManifestQueryResult,
  ReleaseItemsByManifestQueryVars,
  DeployRunsByManifestQueryResult,
  DeployRunsByManifestQueryVars,
  TranslationPolicyVersionQueryResult,
  TranslationPolicyVersionQueryVars,
  ArtifactsQueryResult,
  ArtifactsQueryVars,
  AnalyticsConnectionsQueryResult,
  AnalyticsConnectionsQueryVars,
  MetricsSnapshotsQueryResult,
  MetricsSnapshotsQueryVars,
  GeoObservationsQueryResult,
  GeoObservationsQueryVars,
  ContentInsightsQueryResult,
  ContentInsightsQueryVars,
  InsightEvidenceForInsightQueryResult,
  InsightEvidenceForInsightQueryVars,
  EnhancementProposalsQueryResult,
  EnhancementProposalsQueryVars,
  GithubRepositoriesQueryResult,
  GithubRepositoriesQueryVars,
  DomainAssignmentsQueryResult,
  DomainAssignmentsQueryVars,
  SocialPostDraftsQueryResult,
  SocialPostDraftsQueryVars,
  SocialPostVersionsByDraftQueryResult,
  SocialPostVersionsByDraftQueryVars,
  SocialPublicationsByVersionQueryResult,
  SocialPublicationsByVersionQueryVars,
  SocialAccountsBySiteQueryResult,
  SocialAccountsBySiteQueryVars,
} from "@/gql/documents";

export const ENGINE_TRANSPORT_PENDING_REASON =
  "The engine read transport is not wired: no dispatch client for the pinned read surface exists in this phase (plan §3), so the seam stays pending. It is implemented by fictional fixtures in tests only.";

export class EngineTransportPendingError extends Error {
  constructor() {
    super(ENGINE_TRANSPORT_PENDING_REASON);
    this.name = "EngineTransportPendingError";
  }
}

/** Structured engine error carried at payload level (data.<field>.error). */
export type EnginePayloadError = { code: string; message: string };

export type TransportResult<R> = { payload: R | null; error: EnginePayloadError | null };

/**
 * The engine read transport port. Query operations only — the contract
 * snapshot is read-only in this phase and no mutation dispatch exists.
 */
export interface EngineReadTransport {
  ping(): Promise<TransportResult<PingResult>>;
  readSiteReadiness(vars: SiteReadinessQueryVars): Promise<TransportResult<SiteReadinessQueryResult>>;
  readSite(vars: SiteQueryVars): Promise<TransportResult<SiteQueryResult>>;
  readSiteList(vars: SiteListQueryVars): Promise<TransportResult<SiteListQueryResult>>;
  readAssistantConfigVersions(
    vars: AssistantConfigVersionsQueryVars,
  ): Promise<TransportResult<AssistantConfigVersionsQueryResult>>;
  readMarketingConnections(
    vars: MarketingConnectionsQueryVars,
  ): Promise<TransportResult<MarketingConnectionsQueryResult>>;
  readLeadHandoff(vars: LeadHandoffQueryVars): Promise<TransportResult<LeadHandoffQueryResult>>;
  readLeadHandoffList(
    vars: LeadHandoffListQueryVars,
  ): Promise<TransportResult<LeadHandoffListQueryResult>>;
  readStateTransitions(
    vars: StateTransitionsQueryVars,
  ): Promise<TransportResult<StateTransitionsQueryResult>>;
  readContentDocument(
    vars: ContentDocumentQueryVars,
  ): Promise<TransportResult<ContentDocumentQueryResult>>;
  readContentDocumentList(
    vars: ContentDocumentListQueryVars,
  ): Promise<TransportResult<ContentDocumentListQueryResult>>;
  readContentDocumentVersions(
    vars: ContentDocumentVersionsQueryVars,
  ): Promise<TransportResult<ContentDocumentVersionsQueryResult>>;
  readDecisionRequestList(
    vars: DecisionRequestListQueryVars,
  ): Promise<TransportResult<DecisionRequestListQueryResult>>;
  readReleaseManifest(
    vars: ReleaseManifestQueryVars,
  ): Promise<TransportResult<ReleaseManifestQueryResult>>;
  readReleaseManifestList(
    vars: ReleaseManifestListQueryVars,
  ): Promise<TransportResult<ReleaseManifestListQueryResult>>;
  readReleaseItemsByManifest(
    vars: ReleaseItemsByManifestQueryVars,
  ): Promise<TransportResult<ReleaseItemsByManifestQueryResult>>;
  readDeployRunsByManifest(
    vars: DeployRunsByManifestQueryVars,
  ): Promise<TransportResult<DeployRunsByManifestQueryResult>>;
  readTranslationPolicyForSite(
    vars: TranslationPolicyVersionQueryVars,
  ): Promise<TransportResult<TranslationPolicyVersionQueryResult>>;
  readArtifactList(vars: ArtifactsQueryVars): Promise<TransportResult<ArtifactsQueryResult>>;
  readAnalyticsConnectionList(
    vars: AnalyticsConnectionsQueryVars,
  ): Promise<TransportResult<AnalyticsConnectionsQueryResult>>;
  readMetricsSnapshotList(
    vars: MetricsSnapshotsQueryVars,
  ): Promise<TransportResult<MetricsSnapshotsQueryResult>>;
  readGeoObservationList(
    vars: GeoObservationsQueryVars,
  ): Promise<TransportResult<GeoObservationsQueryResult>>;
  readContentInsightList(
    vars: ContentInsightsQueryVars,
  ): Promise<TransportResult<ContentInsightsQueryResult>>;
  readInsightEvidenceForInsight(
    vars: InsightEvidenceForInsightQueryVars,
  ): Promise<TransportResult<InsightEvidenceForInsightQueryResult>>;
  readEnhancementProposalList(
    vars: EnhancementProposalsQueryVars,
  ): Promise<TransportResult<EnhancementProposalsQueryResult>>;
  readGithubRepositoryList(
    vars: GithubRepositoriesQueryVars,
  ): Promise<TransportResult<GithubRepositoriesQueryResult>>;
  readDomainAssignmentList(
    vars: DomainAssignmentsQueryVars,
  ): Promise<TransportResult<DomainAssignmentsQueryResult>>;
  readSocialPostDrafts(
    vars: SocialPostDraftsQueryVars,
  ): Promise<TransportResult<SocialPostDraftsQueryResult>>;
  readSocialPostVersions(
    vars: SocialPostVersionsByDraftQueryVars,
  ): Promise<TransportResult<SocialPostVersionsByDraftQueryResult>>;
  readSocialPublications(
    vars: SocialPublicationsByVersionQueryVars,
  ): Promise<TransportResult<SocialPublicationsByVersionQueryResult>>;
  readSocialAccounts(
    vars: SocialAccountsBySiteQueryVars,
  ): Promise<TransportResult<SocialAccountsBySiteQueryResult>>;
}
