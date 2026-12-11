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
  Site,
  SiteReadiness,
  SiteListQueryResult,
  AssistantConfigVersion,
  AssistantConfigVersionsQueryResult,
  MarketingConnection,
  MarketingConnectionsQueryResult,
  LeadHandoff,
  LeadHandoffQueryResult,
  LeadHandoffListQueryResult,
  PingResult,
  SiteQueryResult,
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
  async readLeadHandoffList(): Promise<never> {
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
