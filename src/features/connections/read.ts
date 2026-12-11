import "server-only";

/**
 * L4, connections feature — server-side read of the Marketing connection
 * mappings for the scoped site, including readiness evidence (plan §4
 * Connections row; W-01).
 *
 * Zero mappings after a successful authorized read is the explicit
 * `not-connected` state ("no Marketing mapping; readiness evidence is
 * absent"), never `empty` content and never a working-looking control.
 * Readiness evidence is surfaced as recorded presence; no gate is ever
 * normalized away here.
 */

import type { AuthorizedScope } from "@/types/gateway";
import type { EngineReadTransport } from "@/types/engine-transport";
import type { MarketingConnection } from "@/gql/documents";
import { readEngineOperation } from "@/server/engine-read";
import type { FeatureRead } from "@/lib/read-outcome";
import { engineOutcomeAvailability, recordedList } from "@/lib/read-outcome";
import { screenAvailability } from "@/lib/availability-mapping";

export type ConnectionRowView = {
  connectionUuid: string | null;
  siteUuid: string | null;
  mappedEndpoint: string | null;
  mappedPartition: string | null;
  contractVersion: string | null;
  allowedOperations: { recorded: boolean; values: readonly string[] };
  status: string | null;
  /** Readiness evidence, shown as recorded presence; never summarized away. */
  readinessEvidence: { recorded: boolean; raw: string | null };
  updatedBy: string | null;
  updatedAt: string | null;
};

export type ConnectionsView = { rows: ReadonlyArray<ConnectionRowView> };

function connectionViewFor(row: MarketingConnection): ConnectionRowView {
  return {
    connectionUuid: row.connectionUuid,
    siteUuid: row.siteUuid,
    mappedEndpoint: row.mappedEndpoint,
    mappedPartition: row.mappedPartition,
    contractVersion: row.contractVersion,
    allowedOperations: recordedList(row.allowedOperations),
    status: row.status,
    readinessEvidence:
      row.readinessEvidence === null
        ? { recorded: false, raw: null }
        : { recorded: true, raw: row.readinessEvidence },
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt,
  };
}

export async function readConnectionsView(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
}): Promise<FeatureRead<ConnectionsView>> {
  const outcome = await readEngineOperation(() =>
    input.transport.readMarketingConnections({ siteUuid: input.scope.siteUuid }),
  );

  if (outcome.status !== "content") {
    return {
      availability: engineOutcomeAvailability("connections", outcome),
      data: null,
    };
  }

  const rows = outcome.data.marketingConnectionsBySite?.marketingConnectionList ?? null;
  if (rows === null || rows.length === 0) {
    // A successful authorized read that found no Marketing mapping: the
    // screen's explicit not-connected state, not an empty success render.
    return {
      availability: screenAvailability("connections", { kind: "marketing-connection-missing" }),
      data: { rows: [] },
    };
  }

  return { availability: null, data: { rows: rows.map(connectionViewFor) } };
}
