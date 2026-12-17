import "server-only";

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
  type EngineReadDocument,
  enhancementProposalListQuery,
  geoObservationListQuery,
  githubRepositoryListQuery,
  insightEvidenceForInsightQuery,
  leadHandoffListQuery,
  leadHandoffQuery,
  marketingConnectionsBySiteQuery,
  metricsSnapshotListQuery,
  pingQuery,
  releaseItemsByManifestQuery,
  releaseManifestListQuery,
  releaseManifestQuery,
  siteListQuery,
  siteQuery,
  siteReadinessQuery,
  socialAccountsBySiteQuery,
  socialPostDraftsBySiteQuery,
  socialPostVersionsByDraftQuery,
  socialPublicationsByVersionQuery,
  stateTransitionsBySubjectQuery,
  translationPolicyForSiteQuery,
} from "@/gql/documents";
import { engineUrl } from "@/server/engine";
import { NO_SESSION_REASON, signedInCall } from "@/server/session";
import type { EngineReadTransport, TransportResult } from "@/types/engine-transport";

const CALL_TIMEOUT_MS = 15_000;

type JsonObject = Record<string, unknown>;
/** The variables the port declares for one of its operations. */
type Vars<Op extends keyof EngineReadTransport> = Parameters<EngineReadTransport[Op]>[0];

function recordOf(value: unknown): JsonObject | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

/**
 * L2, server-only — the live engine read transport (GW-C5).
 *
 * Every operation POSTs its GraphQL document to the engine route with the
 * session's access token as the bearer and the selected tenant as Part-Id.
 * The engine answers a structured error at payload level, inside
 * `data.<field>.error { code message }` (the snapshot's `EngineErrorType`);
 * that answer is returned as the payload-level error, never thrown. A
 * top-level `errors` entry is the framework's own error (a raised resolver
 * or a refused document) and comes back under the code `graphql`. A refused
 * HTTP status, a dropped connection or a body that is not a GraphQL answer
 * is an ordinary failure: the engine said nothing about the read.
 *
 * A field that answered null is an authorized read that matched nothing: it
 * is the null payload. Any other answer is the `data` object of the document,
 * `{ <field>: value }`, the result type the port declares.
 */
export class LiveEngineReadTransport implements EngineReadTransport {
  constructor(
    private readonly input: { url: string; accessToken: string; partId: string },
    private readonly fetcher: typeof fetch = fetch,
  ) {
    // Without a Part-Id the engine would read its own default partition.
    if (input.partId === "") {
      throw new Error("The engine read transport needs the selected tenant as its Part-Id.");
    }
  }

  ping(): Promise<TransportResult<{ ping: string | null }>> {
    return this.post(pingQuery, {});
  }
  readSiteReadiness(vars: Vars<"readSiteReadiness">) {
    return this.post(siteReadinessQuery, vars);
  }
  readSite(vars: Vars<"readSite">) {
    return this.post(siteQuery, vars);
  }
  readSiteList(vars: Vars<"readSiteList">) {
    return this.post(siteListQuery, vars);
  }
  readAssistantConfigVersions(vars: Vars<"readAssistantConfigVersions">) {
    return this.post(assistantConfigVersionsBySiteQuery, vars);
  }
  readMarketingConnections(vars: Vars<"readMarketingConnections">) {
    return this.post(marketingConnectionsBySiteQuery, vars);
  }
  readLeadHandoff(vars: Vars<"readLeadHandoff">) {
    return this.post(leadHandoffQuery, vars);
  }
  readLeadHandoffList(vars: Vars<"readLeadHandoffList">) {
    return this.post(leadHandoffListQuery, vars);
  }
  readStateTransitions(vars: Vars<"readStateTransitions">) {
    return this.post(stateTransitionsBySubjectQuery, vars);
  }
  readContentDocument(vars: Vars<"readContentDocument">) {
    return this.post(contentDocumentQuery, vars);
  }
  readContentDocumentList(vars: Vars<"readContentDocumentList">) {
    return this.post(contentDocumentListQuery, vars);
  }
  readContentDocumentVersions(vars: Vars<"readContentDocumentVersions">) {
    return this.post(contentDocumentVersionsByDocumentQuery, vars);
  }
  readDecisionRequestList(vars: Vars<"readDecisionRequestList">) {
    return this.post(decisionRequestListQuery, vars);
  }
  readReleaseManifest(vars: Vars<"readReleaseManifest">) {
    return this.post(releaseManifestQuery, vars);
  }
  readReleaseManifestList(vars: Vars<"readReleaseManifestList">) {
    return this.post(releaseManifestListQuery, vars);
  }
  readReleaseItemsByManifest(vars: Vars<"readReleaseItemsByManifest">) {
    return this.post(releaseItemsByManifestQuery, vars);
  }
  readDeployRunsByManifest(vars: Vars<"readDeployRunsByManifest">) {
    return this.post(deployRunsByManifestQuery, vars);
  }
  readTranslationPolicyForSite(vars: Vars<"readTranslationPolicyForSite">) {
    return this.post(translationPolicyForSiteQuery, vars);
  }
  readArtifactList(vars: Vars<"readArtifactList">) {
    return this.post(artifactListQuery, vars);
  }
  readAnalyticsConnectionList(vars: Vars<"readAnalyticsConnectionList">) {
    return this.post(analyticsConnectionListQuery, vars);
  }
  readMetricsSnapshotList(vars: Vars<"readMetricsSnapshotList">) {
    return this.post(metricsSnapshotListQuery, vars);
  }
  readGeoObservationList(vars: Vars<"readGeoObservationList">) {
    return this.post(geoObservationListQuery, vars);
  }
  readContentInsightList(vars: Vars<"readContentInsightList">) {
    return this.post(contentInsightListQuery, vars);
  }
  readInsightEvidenceForInsight(vars: Vars<"readInsightEvidenceForInsight">) {
    return this.post(insightEvidenceForInsightQuery, vars);
  }
  readEnhancementProposalList(vars: Vars<"readEnhancementProposalList">) {
    return this.post(enhancementProposalListQuery, vars);
  }
  readGithubRepositoryList(vars: Vars<"readGithubRepositoryList">) {
    return this.post(githubRepositoryListQuery, vars);
  }
  readDomainAssignmentList(vars: Vars<"readDomainAssignmentList">) {
    return this.post(domainAssignmentListQuery, vars);
  }
  readSocialPostDrafts(vars: Vars<"readSocialPostDrafts">) {
    return this.post(socialPostDraftsBySiteQuery, vars);
  }
  readSocialPostVersions(vars: Vars<"readSocialPostVersions">) {
    return this.post(socialPostVersionsByDraftQuery, vars);
  }
  readSocialPublications(vars: Vars<"readSocialPublications">) {
    return this.post(socialPublicationsByVersionQuery, vars);
  }
  readSocialAccounts(vars: Vars<"readSocialAccounts">) {
    return this.post(socialAccountsBySiteQuery, vars);
  }

  /** One read document through the engine route; the typed operations above are its surface. */
  async post<V, R>(document: EngineReadDocument<V, R>, variables: V): Promise<TransportResult<R>> {
    const response = await this.fetcher(this.input.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        Authorization: `Bearer ${this.input.accessToken}`,
        "Part-Id": this.input.partId,
      },
      body: JSON.stringify({ query: document.document, variables }),
      cache: "no-store",
      signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    });
    const raw = await response.text();
    if (!response.ok) {
      throw new Error(`The engine route answered HTTP ${response.status}: ${raw.trim().slice(0, 200) || "no body"}`);
    }
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      throw new Error(`The engine route answered HTTP ${response.status} with a body that is not JSON.`);
    }
    const envelope = recordOf(body);
    if (envelope === null) {
      throw new Error(`The engine route answered HTTP ${response.status} with a body that is not a GraphQL answer.`);
    }
    const errors = envelope.errors;
    if (Array.isArray(errors) && errors.length > 0) {
      return {
        payload: null,
        error: {
          code: "graphql",
          message: text(recordOf(errors[0])?.message) ?? "The engine returned a GraphQL error without a message.",
        },
      };
    }
    const data = recordOf(envelope.data);
    if (data === null || !(document.name in data)) {
      throw new Error(`The engine answer carries no ${document.name} data.`);
    }
    const value = data[document.name];
    const embedded = recordOf(value)?.error;
    if (embedded !== undefined && embedded !== null) {
      const code = text(recordOf(embedded)?.code);
      const message = text(recordOf(embedded)?.message);
      if (code === null || message === null) {
        throw new Error(`The engine answered ${document.name} with a payload error that names no code or message.`);
      }
      return { payload: null, error: { code, message } };
    }
    if (value === null) return { payload: null, error: null };
    return { payload: data as R, error: null };
  }
}

/**
 * The live transport of the signed-in session and its chosen tenant, or the
 * one reason none can be built: no signed-in session, no selected tenant to
 * read within (the Part-Id), or no configured engine route.
 */
export async function signedInEngineReadTransport(): Promise<
  { transport: LiveEngineReadTransport } | { reason: string }
> {
  const call = await signedInCall();
  if (call === null) return { reason: NO_SESSION_REASON };
  if (call.tenant === null) {
    return { reason: "The session has no selected tenant, so there is no Part-Id to read within; choose a tenant first." };
  }
  let url: string;
  try {
    url = engineUrl();
  } catch (error) {
    return { reason: error instanceof Error ? error.message : String(error) };
  }
  return {
    transport: new LiveEngineReadTransport({
      url,
      accessToken: call.accessToken,
      partId: call.tenant,
    }),
  };
}
