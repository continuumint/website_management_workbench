import "server-only";

/**
 * L4, measurement feature — server-side reads over the sealed data seam
 * (W-06 preview, contract v0.5). Read paths only: analytics connections
 * behind analyticsConnectionList and metrics snapshots behind
 * metricsSnapshotList. E-ANA-01 discipline: an incomplete snapshot surfaces
 * complete=false and its missing sources explicitly, renders windows and
 * data as not available, never as zeros, and no aggregate is ever derived
 * here. A credential ref is a pointer name; rows carry a reference label
 * and no credential value.
 */

import type { AuthorizedScope } from "@/types/gateway";
import type { EngineReadTransport } from "@/types/engine-transport";
import type { AnalyticsConnection, MetricsSnapshot } from "@/gql/documents";
import { readEngineOperation } from "@/server/engine-read";
import type { FeatureRead } from "@/lib/read-outcome";
import {
  combineAvailabilities,
  engineOutcomeAvailability,
  recordedJson,
  recordedList,
} from "@/lib/read-outcome";
import { screenAvailability } from "@/lib/availability-mapping";

export type AnalyticsConnectionRowView = {
  connectionUuid: string | null;
  source: string | null;
  propertyRef: string | null;
  /** Reference label only: the pointer name, never a secret value. */
  credentialReference: { recorded: boolean; label: string | null };
  mappingNotes: { recorded: boolean; raw: string | null };
  status: string | null;
  duplicateWindowHours: number | null;
  updatedBy: string | null;
  updatedAt: string | null;
};


export type WindowView = {
  recorded: boolean;
  label: string | null;
};

export type DataView = {
  recorded: boolean;
  /** Only a complete snapshot's data is rendered, always as recorded JSON. */
  rendered: boolean;
  raw: string | null;
};

export type MetricsSnapshotRowView = {
  snapshotUuid: string | null;
  analyticsConnectionUuid: string | null;
  source: string | null;
  timezone: string | null;
  complete: boolean | null;
  completenessLabel: string;
  window: WindowView;
  data: DataView;
  missingSources: { recorded: boolean; values: readonly string[] };
  updatedBy: string | null;
  updatedAt: string | null;
};

const INCOMPLETE_WINDOW_LABEL =
  "not available — the snapshot is incomplete, so its window is not certified and is never rendered as a zero";
const COMPLETE_LABEL = "Complete";
const INCOMPLETE_LABEL = "Incomplete";
const NOT_REPORTED_LABEL = "Complete: not reported";

export type AnalyticsConnectionsView = {
  rows: ReadonlyArray<AnalyticsConnectionRowView>;
  returnedRows: number;
};
export type MetricsSnapshotsView = {
  rows: ReadonlyArray<MetricsSnapshotRowView>;
  returnedRows: number;
};

export type MeasurementView = {
  connections: AnalyticsConnectionsView | null;
  snapshots: MetricsSnapshotsView | null;
};

export function connectionViewFor(row: AnalyticsConnection): AnalyticsConnectionRowView {
  const credentialRecorded = row.credentialRef !== null;
  return {
    connectionUuid: row.connectionUuid,
    source: row.source,
    propertyRef: row.propertyRef,
    credentialReference: credentialRecorded
      ? { recorded: true, label: `credential reference ${row.credentialRef}` }
      : { recorded: false, label: null },
    mappingNotes: recordedJson(row.mappingNotes),
    status: row.status,
    duplicateWindowHours: row.duplicateWindowHours,
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt,
  };
}

export function snapshotCompleteness(row: MetricsSnapshot): {
  complete: boolean | null;
  completenessLabel: string;
  window: WindowView;
  data: DataView;
} {
  if (row.complete === null) {
    return {
      complete: null,
      completenessLabel: NOT_REPORTED_LABEL,
      window: { recorded: false, label: "not reported" },
      data: { recorded: false, rendered: false, raw: null },
    };
  }
  if (row.complete === false) {
    return {
      complete: false,
      completenessLabel: INCOMPLETE_LABEL,
      window: { recorded: false, label: INCOMPLETE_WINDOW_LABEL },
      data: { recorded: false, rendered: false, raw: null },
    };
  }
  const windowRecorded = row.windowStart !== null && row.windowEnd !== null;
  return {
    complete: true,
    completenessLabel: COMPLETE_LABEL,
    window: windowRecorded
      ? {
          recorded: true,
          label: `${row.windowStart} — ${row.windowEnd} (${row.timezone ?? "timezone not recorded"})`,
        }
      : { recorded: false, label: "not recorded" },
    data: { recorded: row.data !== null, rendered: true, raw: row.data },
  };
}

export function snapshotViewFor(row: MetricsSnapshot): MetricsSnapshotRowView {
  return {
    snapshotUuid: row.snapshotUuid,
    analyticsConnectionUuid: row.analyticsConnectionUuid,
    source: row.source,
    timezone: row.timezone,
    ...snapshotCompleteness(row),
    missingSources: recordedList(row.missingSources),
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt,
  };
}

function emptyWhenNoRows(rows: ReadonlyArray<unknown> | null) {
  return rows === null || rows.length === 0
    ? screenAvailability("measurement", { kind: "authorized-read-empty" })
    : null;
}

export async function readMeasurementView(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
}): Promise<FeatureRead<MeasurementView>> {
  const connectionsOutcome = await readEngineOperation(() =>
    input.transport.readAnalyticsConnectionList({ siteUuid: input.scope.siteUuid }),
  );
  const snapshotsOutcome = await readEngineOperation(() =>
    input.transport.readMetricsSnapshotList({ siteUuid: input.scope.siteUuid }),
  );

  const connectionRows =
    connectionsOutcome.status === "content"
      ? connectionsOutcome.data.analyticsConnectionList?.analyticsConnectionList ?? null
      : null;
  const snapshotRows =
    snapshotsOutcome.status === "content"
      ? snapshotsOutcome.data.metricsSnapshotList?.metricsSnapshotList ?? null
      : null;

  const connectionsAvailability =
    connectionsOutcome.status !== "content"
      ? engineOutcomeAvailability("measurement", connectionsOutcome)
      : emptyWhenNoRows(connectionRows);
  const snapshotsAvailability =
    snapshotsOutcome.status !== "content"
      ? engineOutcomeAvailability("measurement", snapshotsOutcome)
      : emptyWhenNoRows(snapshotRows);

  const connections =
    connectionRows === null
      ? null
      : { rows: connectionRows.map(connectionViewFor), returnedRows: connectionRows.length };
  const snapshots =
    snapshotRows === null
      ? null
      : { rows: snapshotRows.map(snapshotViewFor), returnedRows: snapshotRows.length };

  return {
    availability: combineAvailabilities([connectionsAvailability, snapshotsAvailability]),
    data: connections === null && snapshots === null ? null : { connections, snapshots },
  };
}
