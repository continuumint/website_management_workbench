/**
 * Live validation of the workbench GraphQL read documents against the real
 * engine harness (`python -m website_management_engine.dev_server`).
 *
 * Every registered read document is POSTed to a freshly spawned harness and
 * the response is checked in two ways:
 *
 * 1. acceptance: HTTP 200, a `data` payload for the document's field and no
 *    error payload (transport `errors` or payload-level `data.<field>.error`).
 * 2. structure: response keys match the TypeScript interfaces declared in
 *    src/gql/documents.ts (generated plan; a key list that lists a key the
 *    interface does not have fails typecheck, and a key list that misses one
 *    the engine returns fails at runtime).
 *
 * The harness (and its TEST_DATABASE_URL) is spawned here; when python, the
 * wme database or the engine repo is unavailable the whole suite SKIPS with
 * the reason. Set WMS_ENGINE_URL to exercise an already-running harness.
 */

import { spawn } from "node:child_process";
import path from "node:path";
import { createConnection, createServer, type AddressInfo } from "node:net";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  analyticsConnectionListQuery,
  artifactListQuery,
  assistantConfigVersionsBySiteQuery,
  contentDocumentListQuery,
  contentDocumentQuery,
  contentDocumentVersionsByDocumentQuery,
  contentInsightListQuery,
  decisionRequestListQuery,
  deployRunsByManifestQuery,
  domainAssignmentListQuery,
  enhancementProposalListQuery,
  githubRepositoryListQuery,
  geoObservationListQuery,
  type EngineReadDocument,
  leadHandoffListQuery,
  leadHandoffQuery,
  marketingConnectionsBySiteQuery,
  metricsSnapshotListQuery,
  insightEvidenceForInsightQuery,
  InsightEvidenceForInsightQueryResult,
  pingQuery,
  readDocuments,
  releaseItemsByManifestQuery,
  releaseManifestListQuery,
  translationPolicyForSiteQuery,
  releaseManifestQuery,
  siteListQuery,
  siteQuery,
  siteReadinessQuery,
  socialAccountsBySiteQuery,
  socialPostDraftsBySiteQuery,
  socialPostVersionsByDraftQuery,
  socialPublicationsByVersionQuery,
  stateTransitionsBySubjectQuery,
  type AnalyticsConnectionsQueryResult,
  type ArtifactsQueryResult,
  type AssistantConfigVersionsQueryResult,
  type ContentDocumentListQueryResult,
  type ContentDocumentQueryResult,
  type ContentDocumentVersionsQueryResult,
  type ContentInsightsQueryResult,
  type DecisionRequestListQueryResult,
  type DeployRunsByManifestQueryResult,
  type DomainAssignmentsQueryResult,
  type EnhancementProposalsQueryResult,
  type GeoObservationsQueryResult,
  type GithubRepositoriesQueryResult,
  type LeadHandoffListQueryResult,
  type LeadHandoffQueryResult,
  type MarketingConnectionsQueryResult,
  type MetricsSnapshotsQueryResult,
  type PingResult,
  type ReleaseItemsByManifestQueryResult,
  type ReleaseManifestListQueryResult,
  type ReleaseManifestQueryResult,
  type SiteListQueryResult,
  type SiteQueryResult,
  type SiteReadinessQueryResult,
  type SocialAccountsBySiteQueryResult,
  type SocialPostDraftsQueryResult,
  type SocialPostVersionsByDraftQueryResult,
  type SocialPublicationsByVersionQueryResult,
  type StateTransitionsQueryResult,
  type TranslationPolicyVersionQueryResult,
} from "@/gql/documents";

const ENGINE_REPO_ROOT = path.resolve(
  import.meta.dirname,
  "..",
  "..",
  "website_management_engine",
);
const DATABASE_URL =
  process.env.WMS_TEST_DATABASE_URL ??
  "postgresql+psycopg2://wme:wme-local@127.0.0.1:5433/wme";
const READINESS_TIMEOUT_MS = 30_000;
const READINESS_INTERVAL_MS = 500;

/**
 * Compiles a key list whose literal must name every key of `E` and nothing
 * else: extra keys miss `Record<keyof E, true>`, missing keys are incomplete
 * for it. The returned array is the runtime expectation.
 */
function shapeOf<E extends object>(shape: Record<keyof E, true>): string[] {
  return Object.keys(shape);
}

/** Runtime view of one plan entry; the plan literal stays exact. */
type PlanRuntime = {
  doc: EngineReadDocument<unknown, unknown>;
  vars: object;
  dataKeys: string[];
  envelopeKeys: string[] | null;
  elementKeys: string[] | null;
};

type PlanOf<D extends EngineReadDocument<unknown, unknown>> =
  D extends EngineReadDocument<infer V, unknown>
    ? {
        doc: D;
        vars: V;
        dataKeys: string[];
        envelopeKeys: string[] | null;
        elementKeys: string[] | null;
      }
    : never;

/** Documents to their declared variable and result interfaces. */
const plan = {
  pingQuery: {
    doc: pingQuery,
    vars: {  },
    dataKeys: shapeOf<PingResult>({ ping: true }),
    envelopeKeys: null,
    elementKeys: null,
  } satisfies PlanOf<typeof pingQuery>,
  siteReadinessQuery: {
    doc: siteReadinessQuery,
    vars: { siteId: "probe-site" },
    dataKeys: shapeOf<SiteReadinessQueryResult>({ siteReadiness: true }),
    envelopeKeys: shapeOf<NonNullable<SiteReadinessQueryResult["siteReadiness"]>>({ siteId: true, configVersionState: true, marketingConnectionState: true, intakeCertified: true, openGates: true, expiredSessions: true, pendingReconciliations: true, openMonitoringEvents: true, recentFailedAttempts: true }),
    elementKeys: null,
  } satisfies PlanOf<typeof siteReadinessQuery>,
  siteQuery: {
    doc: siteQuery,
    vars: {  },
    dataKeys: shapeOf<SiteQueryResult>({ site: true }),
    envelopeKeys: shapeOf<NonNullable<SiteQueryResult["site"]>>({ partitionKey: true, tenantUuid: true, siteUuid: true, origin: true, allowedLocales: true, sourceLocale: true, authorityMode: true, activeConfigVersionUuid: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true, activeAssistantConfigVersion: true }),
    elementKeys: null,
  } satisfies PlanOf<typeof siteQuery>,
  siteListQuery: {
    doc: siteListQuery,
    vars: {  },
    dataKeys: shapeOf<SiteListQueryResult>({ siteList: true }),
    envelopeKeys: shapeOf<NonNullable<SiteListQueryResult["siteList"]>>({ pageSize: true, pageNumber: true, total: true, siteList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<SiteListQueryResult["siteList"]>["siteList"]>[number]>({ partitionKey: true, tenantUuid: true, siteUuid: true, origin: true, allowedLocales: true, sourceLocale: true, authorityMode: true, activeConfigVersionUuid: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true, activeAssistantConfigVersion: true }),
  } satisfies PlanOf<typeof siteListQuery>,
  assistantConfigVersionsBySiteQuery: {
    doc: assistantConfigVersionsBySiteQuery,
    vars: {  },
    dataKeys: shapeOf<AssistantConfigVersionsQueryResult>({ assistantConfigVersionsBySite: true }),
    envelopeKeys: shapeOf<NonNullable<AssistantConfigVersionsQueryResult["assistantConfigVersionsBySite"]>>({ pageSize: true, pageNumber: true, total: true, assistantConfigVersionList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<AssistantConfigVersionsQueryResult["assistantConfigVersionsBySite"]>["assistantConfigVersionList"]>[number]>({ partitionKey: true, configVersionUuid: true, siteUuid: true, versionNo: true, status: true, knowledgeScope: true, allowedLeadFields: true, allowedTools: true, disclosure: true, consentPolicyVersion: true, modelProvider: true, modelName: true, modelTermsVersion: true, sessionExpiryPolicy: true, approvedAt: true, approvedBy: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof assistantConfigVersionsBySiteQuery>,
  marketingConnectionsBySiteQuery: {
    doc: marketingConnectionsBySiteQuery,
    vars: {  },
    dataKeys: shapeOf<MarketingConnectionsQueryResult>({ marketingConnectionsBySite: true }),
    envelopeKeys: shapeOf<NonNullable<MarketingConnectionsQueryResult["marketingConnectionsBySite"]>>({ pageSize: true, pageNumber: true, total: true, marketingConnectionList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<MarketingConnectionsQueryResult["marketingConnectionsBySite"]>["marketingConnectionList"]>[number]>({ partitionKey: true, connectionUuid: true, siteUuid: true, mappedEndpoint: true, mappedPartition: true, contractVersion: true, allowedOperations: true, readinessEvidence: true, status: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof marketingConnectionsBySiteQuery>,
  leadHandoffQuery: {
    doc: leadHandoffQuery,
    vars: {  },
    dataKeys: shapeOf<LeadHandoffQueryResult>({ leadHandoff: true }),
    envelopeKeys: shapeOf<NonNullable<LeadHandoffQueryResult["leadHandoff"]>>({ partitionKey: true, handoffUuid: true, sessionUuid: true, siteUuid: true, marketingConnectionUuid: true, submissionKey: true, confirmedPayloadHmac: true, consentPolicyVersion: true, remoteReceiptReference: true, recoveryState: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
    elementKeys: null,
  } satisfies PlanOf<typeof leadHandoffQuery>,
  leadHandoffListQuery: {
    doc: leadHandoffListQuery,
    vars: {  },
    dataKeys: shapeOf<LeadHandoffListQueryResult>({ leadHandoffList: true }),
    envelopeKeys: shapeOf<NonNullable<LeadHandoffListQueryResult["leadHandoffList"]>>({ pageSize: true, pageNumber: true, total: true, leadHandoffList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<LeadHandoffListQueryResult["leadHandoffList"]>["leadHandoffList"]>[number]>({ partitionKey: true, handoffUuid: true, sessionUuid: true, siteUuid: true, marketingConnectionUuid: true, submissionKey: true, confirmedPayloadHmac: true, consentPolicyVersion: true, remoteReceiptReference: true, recoveryState: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof leadHandoffListQuery>,
  stateTransitionsBySubjectQuery: {
    doc: stateTransitionsBySubjectQuery,
    vars: {  },
    dataKeys: shapeOf<StateTransitionsQueryResult>({ stateTransitionsBySubject: true }),
    envelopeKeys: shapeOf<NonNullable<StateTransitionsQueryResult["stateTransitionsBySubject"]>>({ pageSize: true, pageNumber: true, total: true, stateTransitionList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<StateTransitionsQueryResult["stateTransitionsBySubject"]>["stateTransitionList"]>[number]>({ partitionKey: true, transitionUuid: true, siteUuid: true, entityType: true, entityUuid: true, fromState: true, toState: true, trigger: true, actorKind: true, actorPrincipal: true, correlationId: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof stateTransitionsBySubjectQuery>,
  contentDocumentQuery: {
    doc: contentDocumentQuery,
    vars: { documentUuid: "probe-document" },
    dataKeys: shapeOf<ContentDocumentQueryResult>({ contentDocument: true }),
    envelopeKeys: shapeOf<NonNullable<ContentDocumentQueryResult["contentDocument"]>>({ partitionKey: true, documentUuid: true, siteUuid: true, collectionUuid: true, slug: true, title: true, documentType: true, source: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
    elementKeys: null,
  } satisfies PlanOf<typeof contentDocumentQuery>,
  contentDocumentListQuery: {
    doc: contentDocumentListQuery,
    vars: {  },
    dataKeys: shapeOf<ContentDocumentListQueryResult>({ contentDocumentList: true }),
    envelopeKeys: shapeOf<NonNullable<ContentDocumentListQueryResult["contentDocumentList"]>>({ pageSize: true, pageNumber: true, total: true, contentDocumentList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<ContentDocumentListQueryResult["contentDocumentList"]>["contentDocumentList"]>[number]>({ partitionKey: true, documentUuid: true, siteUuid: true, collectionUuid: true, slug: true, title: true, documentType: true, source: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof contentDocumentListQuery>,
  contentDocumentVersionsByDocumentQuery: {
    doc: contentDocumentVersionsByDocumentQuery,
    vars: { documentUuid: "probe-document" },
    dataKeys: shapeOf<ContentDocumentVersionsQueryResult>({ contentDocumentVersionsByDocument: true }),
    envelopeKeys: shapeOf<NonNullable<ContentDocumentVersionsQueryResult["contentDocumentVersionsByDocument"]>>({ pageSize: true, pageNumber: true, total: true, contentVersionList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<ContentDocumentVersionsQueryResult["contentDocumentVersionsByDocument"]>["contentVersionList"]>[number]>({ partitionKey: true, versionUuid: true, siteUuid: true, documentUuid: true, localeContentUuid: true, locale: true, versionNo: true, contentHash: true, content: true, sourceType: true, sourceRef: true, sourceHash: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof contentDocumentVersionsByDocumentQuery>,
  decisionRequestListQuery: {
    doc: decisionRequestListQuery,
    vars: {  },
    dataKeys: shapeOf<DecisionRequestListQueryResult>({ decisionRequestList: true }),
    envelopeKeys: shapeOf<NonNullable<DecisionRequestListQueryResult["decisionRequestList"]>>({ pageSize: true, pageNumber: true, total: true, decisionRequestList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<DecisionRequestListQueryResult["decisionRequestList"]>["decisionRequestList"]>[number]>({ partitionKey: true, requestUuid: true, siteUuid: true, subjectType: true, subjectUuid: true, subjectHash: true, requestType: true, requestedBy: true, status: true, resolvedDecisionUuid: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof decisionRequestListQuery>,
  releaseManifestQuery: {
    doc: releaseManifestQuery,
    vars: { manifestUuid: "probe-manifest" },
    dataKeys: shapeOf<ReleaseManifestQueryResult>({ releaseManifest: true }),
    envelopeKeys: shapeOf<NonNullable<ReleaseManifestQueryResult["releaseManifest"]>>({ partitionKey: true, manifestUuid: true, siteUuid: true, targetUuid: true, title: true, status: true, manifestHash: true, itemCount: true, frozenBy: true, frozenAt: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
    elementKeys: null,
  } satisfies PlanOf<typeof releaseManifestQuery>,
  releaseManifestListQuery: {
    doc: releaseManifestListQuery,
    vars: {  },
    dataKeys: shapeOf<ReleaseManifestListQueryResult>({ releaseManifestList: true }),
    envelopeKeys: shapeOf<NonNullable<ReleaseManifestListQueryResult["releaseManifestList"]>>({ pageSize: true, pageNumber: true, total: true, releaseManifestList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<ReleaseManifestListQueryResult["releaseManifestList"]>["releaseManifestList"]>[number]>({ partitionKey: true, manifestUuid: true, siteUuid: true, targetUuid: true, title: true, status: true, manifestHash: true, itemCount: true, frozenBy: true, frozenAt: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof releaseManifestListQuery>,
  releaseItemsByManifestQuery: {
    doc: releaseItemsByManifestQuery,
    vars: { manifestUuid: "probe-manifest" },
    dataKeys: shapeOf<ReleaseItemsByManifestQueryResult>({ releaseItemsByManifest: true }),
    envelopeKeys: shapeOf<NonNullable<ReleaseItemsByManifestQueryResult["releaseItemsByManifest"]>>({ pageSize: true, pageNumber: true, total: true, releaseItemList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<ReleaseItemsByManifestQueryResult["releaseItemsByManifest"]>["releaseItemList"]>[number]>({ partitionKey: true, itemUuid: true, manifestUuid: true, itemIndex: true, itemType: true, subjectUuid: true, subjectHash: true, exactVersion: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof releaseItemsByManifestQuery>,
  deployRunsByManifestQuery: {
    doc: deployRunsByManifestQuery,
    vars: { manifestUuid: "probe-manifest" },
    dataKeys: shapeOf<DeployRunsByManifestQueryResult>({ deployRunsByManifest: true }),
    envelopeKeys: shapeOf<NonNullable<DeployRunsByManifestQueryResult["deployRunsByManifest"]>>({ pageSize: true, pageNumber: true, total: true, deployRunList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<DeployRunsByManifestQueryResult["deployRunsByManifest"]>["deployRunList"]>[number]>({ partitionKey: true, deployRunUuid: true, manifestUuid: true, siteUuid: true, targetUuid: true, manifestHash: true, status: true, outcome: true, evidence: true, fenceToken: true, fenceTokenHash: true, leaseSeconds: true, leaseExpiresAt: true, startedBy: true, startedAt: true, completedAt: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof deployRunsByManifestQuery>,
  translationPolicyForSiteQuery: {
    doc: translationPolicyForSiteQuery,
    vars: { siteUuid: "probe-site" },
    dataKeys: shapeOf<TranslationPolicyVersionQueryResult>({ translationPolicyForSite: true }),
    envelopeKeys: shapeOf<NonNullable<TranslationPolicyVersionQueryResult["translationPolicyForSite"]>>({ partitionKey: true, policyUuid: true, siteUuid: true, version: true, requiredLocales: true, optionalLocales: true, staleAfterHours: true, status: true, supersededByUuid: true, requiredLocaleCount: true, optionalLocaleCount: true, hasRequiredLocales: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
    elementKeys: null,
  } satisfies PlanOf<typeof translationPolicyForSiteQuery>,
  artifactListQuery: {
    doc: artifactListQuery,
    vars: {  },
    dataKeys: shapeOf<ArtifactsQueryResult>({ artifactList: true }),
    envelopeKeys: shapeOf<NonNullable<ArtifactsQueryResult["artifactList"]>>({ pageSize: true, pageNumber: true, total: true, artifactList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<ArtifactsQueryResult["artifactList"]>["artifactList"]>[number]>({ partitionKey: true, artifactUuid: true, siteUuid: true, kind: true, locale: true, generatedFromPolicyUuid: true, generatedFromContentVersionUuids: true, contentHash: true, content: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof artifactListQuery>,
  analyticsConnectionListQuery: {
    doc: analyticsConnectionListQuery,
    vars: {  },
    dataKeys: shapeOf<AnalyticsConnectionsQueryResult>({ analyticsConnectionList: true }),
    envelopeKeys: shapeOf<NonNullable<AnalyticsConnectionsQueryResult["analyticsConnectionList"]>>({ pageSize: true, pageNumber: true, total: true, analyticsConnectionList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<AnalyticsConnectionsQueryResult["analyticsConnectionList"]>["analyticsConnectionList"]>[number]>({ partitionKey: true, connectionUuid: true, siteUuid: true, source: true, propertyRef: true, credentialRef: true, mappingNotes: true, duplicateWindowHours: true, status: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof analyticsConnectionListQuery>,
  metricsSnapshotListQuery: {
    doc: metricsSnapshotListQuery,
    vars: {  },
    dataKeys: shapeOf<MetricsSnapshotsQueryResult>({ metricsSnapshotList: true }),
    envelopeKeys: shapeOf<NonNullable<MetricsSnapshotsQueryResult["metricsSnapshotList"]>>({ pageSize: true, pageNumber: true, total: true, metricsSnapshotList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<MetricsSnapshotsQueryResult["metricsSnapshotList"]>["metricsSnapshotList"]>[number]>({ partitionKey: true, snapshotUuid: true, siteUuid: true, analyticsConnectionUuid: true, source: true, windowStart: true, windowEnd: true, timezone: true, data: true, complete: true, missingSources: true, snapshotHash: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof metricsSnapshotListQuery>,
  geoObservationListQuery: {
    doc: geoObservationListQuery,
    vars: {  },
    dataKeys: shapeOf<GeoObservationsQueryResult>({ geoObservationList: true }),
    envelopeKeys: shapeOf<NonNullable<GeoObservationsQueryResult["geoObservationList"]>>({ pageSize: true, pageNumber: true, total: true, geoObservationList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<GeoObservationsQueryResult["geoObservationList"]>["geoObservationList"]>[number]>({ observationHash: true, partitionKey: true, observationUuid: true, siteUuid: true, queryCohort: true, locale: true, surface: true, status: true, observedAt: true, citationRefs: true, evidenceNotes: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof geoObservationListQuery>,
  contentInsightListQuery: {
    doc: contentInsightListQuery,
    vars: {  },
    dataKeys: shapeOf<ContentInsightsQueryResult>({ contentInsightList: true }),
    envelopeKeys: shapeOf<NonNullable<ContentInsightsQueryResult["contentInsightList"]>>({ pageSize: true, pageNumber: true, total: true, contentInsightList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<ContentInsightsQueryResult["contentInsightList"]>["contentInsightList"]>[number]>({ partitionKey: true, insightUuid: true, siteUuid: true, hypothesis: true, baselineWindowStart: true, baselineWindowEnd: true, comparisonWindowStart: true, comparisonWindowEnd: true, baselineContentVersionUuid: true, confounderNotes: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof contentInsightListQuery>,
  insightEvidenceForInsightQuery: {
    doc: insightEvidenceForInsightQuery,
    vars: { insightUuid: "probe-insight" },
    dataKeys: shapeOf<InsightEvidenceForInsightQueryResult>({ insightEvidenceForInsight: true }),
    envelopeKeys: null,
    elementKeys: shapeOf<NonNullable<NonNullable<InsightEvidenceForInsightQueryResult["insightEvidenceForInsight"]>>[number]>({ partitionKey: true, insightUuid: true, evidenceType: true, evidenceUuid: true }),
  } satisfies PlanOf<typeof insightEvidenceForInsightQuery>,
  enhancementProposalListQuery: {
    doc: enhancementProposalListQuery,
    vars: {  },
    dataKeys: shapeOf<EnhancementProposalsQueryResult>({ enhancementProposalList: true }),
    envelopeKeys: shapeOf<NonNullable<EnhancementProposalsQueryResult["enhancementProposalList"]>>({ pageSize: true, pageNumber: true, total: true, enhancementProposalList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<EnhancementProposalsQueryResult["enhancementProposalList"]>["enhancementProposalList"]>[number]>({ partitionKey: true, proposalUuid: true, siteUuid: true, insightUuid: true, baselineContentVersionUuid: true, targetContentVersionUuid: true, proposedText: true, limitations: true, status: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof enhancementProposalListQuery>,
  githubRepositoryListQuery: {
    doc: githubRepositoryListQuery,
    vars: {  },
    dataKeys: shapeOf<GithubRepositoriesQueryResult>({ githubRepositoryList: true }),
    envelopeKeys: shapeOf<NonNullable<GithubRepositoriesQueryResult["githubRepositoryList"]>>({ pageSize: true, pageNumber: true, total: true, githubRepositoryList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<GithubRepositoriesQueryResult["githubRepositoryList"]>["githubRepositoryList"]>[number]>({ partitionKey: true, repositoryUuid: true, siteUuid: true, repoOwner: true, repoName: true, mappingNotes: true, duplicateWindowHours: true, status: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof githubRepositoryListQuery>,
  domainAssignmentListQuery: {
    doc: domainAssignmentListQuery,
    vars: {  },
    dataKeys: shapeOf<DomainAssignmentsQueryResult>({ domainAssignmentList: true }),
    envelopeKeys: shapeOf<NonNullable<DomainAssignmentsQueryResult["domainAssignmentList"]>>({ pageSize: true, pageNumber: true, total: true, domainAssignmentList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<DomainAssignmentsQueryResult["domainAssignmentList"]>["domainAssignmentList"]>[number]>({ partitionKey: true, assignmentUuid: true, siteUuid: true, domain: true, provider: true, mappingNotes: true, duplicateWindowHours: true, status: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof domainAssignmentListQuery>,
  socialPostDraftsBySiteQuery: {
    doc: socialPostDraftsBySiteQuery,
    vars: {  },
    dataKeys: shapeOf<SocialPostDraftsQueryResult>({ socialPostDraftsBySite: true }),
    envelopeKeys: shapeOf<NonNullable<SocialPostDraftsQueryResult["socialPostDraftsBySite"]>>({ pageSize: true, pageNumber: true, total: true, socialPostDraftList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<SocialPostDraftsQueryResult["socialPostDraftsBySite"]>["socialPostDraftList"]>[number]>({ partitionKey: true, draftUuid: true, siteUuid: true, tenantUuid: true, platform: true, body: true, mediaRefs: true, linkMetadata: true, status: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof socialPostDraftsBySiteQuery>,
  socialPostVersionsByDraftQuery: {
    doc: socialPostVersionsByDraftQuery,
    vars: { draftUuid: "probe-draft" },
    dataKeys: shapeOf<SocialPostVersionsByDraftQueryResult>({ socialPostVersionsByDraft: true }),
    envelopeKeys: shapeOf<NonNullable<SocialPostVersionsByDraftQueryResult["socialPostVersionsByDraft"]>>({ pageSize: true, pageNumber: true, total: true, socialPostVersionList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<SocialPostVersionsByDraftQueryResult["socialPostVersionsByDraft"]>["socialPostVersionList"]>[number]>({ partitionKey: true, versionUuid: true, draftUuid: true, siteUuid: true, tenantUuid: true, platform: true, body: true, mediaRefs: true, linkMetadata: true, postHash: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof socialPostVersionsByDraftQuery>,
  socialPublicationsByVersionQuery: {
    doc: socialPublicationsByVersionQuery,
    vars: { versionUuid: "probe-version" },
    dataKeys: shapeOf<SocialPublicationsByVersionQueryResult>({ socialPublicationsByVersion: true }),
    envelopeKeys: shapeOf<NonNullable<SocialPublicationsByVersionQueryResult["socialPublicationsByVersion"]>>({ pageSize: true, pageNumber: true, total: true, socialPublicationList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<SocialPublicationsByVersionQueryResult["socialPublicationsByVersion"]>["socialPublicationList"]>[number]>({ partitionKey: true, publicationUuid: true, versionUuid: true, draftUuid: true, siteUuid: true, destination: true, platform: true, postHash: true, status: true, outcome: true, providerRefs: true, observationEvidence: true, fenceToken: true, fenceTokenHash: true, reconciliation: true, leaseSeconds: true, leaseExpiresAt: true, startedBy: true, completedAt: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof socialPublicationsByVersionQuery>,
  socialAccountsBySiteQuery: {
    doc: socialAccountsBySiteQuery,
    vars: {  },
    dataKeys: shapeOf<SocialAccountsBySiteQueryResult>({ socialAccountsBySite: true }),
    envelopeKeys: shapeOf<NonNullable<SocialAccountsBySiteQueryResult["socialAccountsBySite"]>>({ pageSize: true, pageNumber: true, total: true, socialAccountConnectionList: true }),
    elementKeys: shapeOf<NonNullable<NonNullable<SocialAccountsBySiteQueryResult["socialAccountsBySite"]>["socialAccountConnectionList"]>[number]>({ partitionKey: true, connectionUuid: true, siteUuid: true, tenantUuid: true, platform: true, accountHandle: true, credentialRef: true, mappingNotes: true, status: true, linkedBy: true, revision: true, createdBy: true, createdAt: true, updatedBy: true, updatedAt: true }),
  } satisfies PlanOf<typeof socialAccountsBySiteQuery>,
};

/**
 * Reachability probe for the harness's PostgreSQL: a TCP connect is the
 * reachability signal; PostgreSQL itself is silent until it receives a
 * startup packet, so the connection is torn down without a protocol
 * exchange. Returns null when reachable, else the last failure reason.
 */
function probeTcp(host: string, port: number): Promise<string | null> {
  const attempt = () =>
    new Promise<string | null>((resolve) => {
      const socket = createConnection({ host, port });
      let done = false;
      const finish = (why: string | null) => {
        if (done) return;
        done = true;
        socket.destroy();
        resolve(why);
      };
      socket.setTimeout(3_000, () => finish("connection attempt timed out"));
      socket.on("connect", () => finish(null));
      socket.on("error", (err) => finish(err.message));
    });

  return (async () => {
    let last = "no attempt";
    for (let attemptNo = 1; attemptNo <= 3; attemptNo++) {
      const failure = await attempt();
      if (failure === null) return null;
      last = failure;
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
    return last;
  })();
}


const entries: PlanRuntime[] = Object.values(plan) as PlanRuntime[];


const PRINCIPAL = { endpoint_id: "wme-live-test", part_id: "live-documents" };

type GqlBody = {
  data?: Record<string, unknown>;
  errors?: Array<{ message?: string }>;
};

async function dispatch(
  url: string,
  query: string,
  variables: object,
): Promise<{ status: number; body: GqlBody }> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Test-Principal": JSON.stringify(PRINCIPAL),
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(10_000),
  });
  const text = await response.text();
  let body: GqlBody;
  try {
    body = JSON.parse(text) as GqlBody;
  } catch {
    throw new Error(
      `harness returned non-JSON (status ${response.status}): ${text.slice(0, 200)}`,
    );
  }
  return { status: response.status, body };
}

async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

function sortedKeys(value: Record<string, unknown>): string[] {
  return Object.keys(value).sort();
}

describe("live engine read documents", () => {
  let engineUrl: string | null = null;
  let skipReason: string | null = "python or the engine repo is unavailable";
  let child: ReturnType<typeof spawn> | null = null;

  beforeAll(async () => {
    const configured = process.env.WMS_ENGINE_URL;
    if (configured) {
      engineUrl = configured.endsWith("/graphql")
        ? configured
        : `${configured.replace(/\/$/, "")}/graphql`;
      skipReason = null;
      return;
    }

    let startup: Promise<Error | null> | null = null;
    let lastError: string | null = null;
    try {
      const port = await freePort();
      const url = `http://127.0.0.1:${port}/graphql`;
      const stderr: string[] = [];
      child = spawn(
        "python",
        ["-m", "website_management_engine.dev_server", "--port", String(port)],
        {
          cwd: ENGINE_REPO_ROOT,
          env: { ...process.env, TEST_DATABASE_URL: DATABASE_URL },
          stdio: ["ignore", "ignore", "pipe"],
        },
      );
      child.stderr?.on("data", (chunk: Buffer) => {
        stderr.push(chunk.toString());
      });
      startup = new Promise<Error | null>((resolve) => {
        child?.on("error", (err: NodeJS.ErrnoException) =>
          resolve(
            err.code === "ENOENT"
              ? new Error("python is not on PATH")
              : new Error(`could not spawn the engine harness: ${err.message}`),
          ),
        );
        child?.on("exit", (code) =>
          resolve(
            code === null
              ? null
              : new Error(
                  `engine harness exited early (code ${code}): ${stderr
                    .join("")
                    .trimEnd()
                    .slice(-300)}`,
                ),
          ),
        );
      });

      const deadline = Date.now() + READINESS_TIMEOUT_MS;
      let ready = false;
      while (Date.now() < deadline) {
        const stopped = await Promise.race([startup, Promise.resolve(null)]);
        if (stopped instanceof Error) {
          skipReason = stopped.message;
          return;
        }
        try {
          const { body } = await dispatch(url, "{ ping }", {});
          if (!body.errors) {
            ready = true;
            break;
          }
        } catch (err) {
          lastError = err instanceof Error ? err.message : String(err);
        }
        await new Promise((resolve) => setTimeout(resolve, READINESS_INTERVAL_MS));
      }
      if (!ready) {
        skipReason = `engine harness never answered ${url}: ${lastError ?? "readiness timed out"}`;
        return;
      }

      const dbMatch = DATABASE_URL.match(/@([^:/]+):(\d+)/);
      if (!dbMatch) throw new Error(`TEST_DATABASE_URL is not parseable: ${DATABASE_URL}`);
      const dbFailure = await probeTcp(dbMatch[1] as string, Number(dbMatch[2]));
      if (dbFailure) {
        skipReason = `wme PostgreSQL database is unavailable on ${dbMatch[1]}:${dbMatch[2]}: ${dbFailure}`;
        return;
      }

      const { body } = await dispatch(url, "{ siteList { total } }", {});
      if (body.errors?.some((error) => error.message)) {
        skipReason = `database unavailable: ${body.errors.map((error) => error.message).join("; ")}`;
        return;
      }
      engineUrl = url;
      skipReason = null;
    } catch (err) {
      skipReason = `could not start the engine harness: ${err instanceof Error ? err.message : String(err)}`;
    }
  }, 60_000);

  afterAll(async () => {
    if (!child) return;
    const exited = new Promise<void>((resolve) => child?.on("exit", resolve));
    child.kill();
    await Promise.race([
      exited,
      new Promise((resolve) => setTimeout(resolve, 5_000)),
    ]);
    if (!child.exitCode) child.kill("SIGKILL");
  });

  it("maps every registered read document", () => {
    expect(new Set(entries.map((entry) => entry.doc.name))).toEqual(
      new Set(readDocuments.map((document) => document.name)),
    );
  });

  for (const entry of entries) {
    it(entry.doc.name, async (ctx) => {
      if (skipReason) {
        ctx.skip(true, skipReason);
        return;
      }
      const { status, body } = await dispatch(
        engineUrl as string,
        entry.doc.document,
        entry.vars,
      );
      expect(status).toBe(200);
      expect(body.errors ?? []).toEqual([]);
      expect(body.data ?? undefined, `data.${entry.dataKeys[0]} is missing`).toBeDefined();
      expect(sortedKeys(body.data as Record<string, unknown>)).toEqual(
        [...entry.dataKeys].sort(),
      );

      const data = body.data as Record<string, unknown>;
      const field = entry.dataKeys[0] as string;
      const envelope = data[field];
      if (
        envelope !== null &&
        typeof envelope === "object" &&
        !Array.isArray(envelope)
      ) {
        if ("error" in envelope) {
          throw new Error(
            `engine rejected ${entry.doc.name}: ${JSON.stringify(envelope)}`,
          );
        }
        if (entry.envelopeKeys) {
          expect(sortedKeys(envelope as Record<string, unknown>)).toEqual(
            [...entry.envelopeKeys].sort(),
          );
        }
        if (entry.elementKeys) {
          const records = Object.entries(envelope as Record<string, unknown>).find(
            ([, value]) =>
              Array.isArray(value) &&
              value.length > 0 &&
              typeof value[0] === "object",
          );
          if (records) {
            const first = (records[1] as unknown[])[0] as Record<string, unknown>;
            expect(sortedKeys(first)).toEqual([...entry.elementKeys].sort());
          }
        }
      }
    });
  }
});
