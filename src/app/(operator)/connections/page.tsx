import type { ReactNode } from "react";

import { AvailabilityNotice } from "@/components/kit/availability-state";
import { Panel } from "@/components/kit/panel";
import { RecordTable, type RecordColumn, type RecordRow } from "@/components/kit/record-table";
import { ScreenHeader } from "@/components/kit/screen-header";

import { readConnectionsView, type ConnectionRowView } from "@/features/connections/read";
import { requireScreenKind } from "@/server/capability-guards";
import { getSession } from "@/server/session";

import { engineReadScreen } from "../engine-read-screen";

/**
 * L5 — Marketing connections screen (plan §4 Connections row). Rows come
 * live from marketingConnectionsBySite of the Engine for the session's site,
 * with readiness evidence as recorded presence. Zero mappings after a
 * successful authorized read is the explicit not-connected state.
 */

const MONO = "font-mono text-meta";
const EVIDENCE = "whitespace-pre-wrap break-all font-mono text-meta";

const COLUMNS: ReadonlyArray<RecordColumn> = [
  { key: "connection", header: "Connection" },
  { key: "site", header: "Site" },
  { key: "endpoint", header: "Mapped endpoint" },
  { key: "partition", header: "Mapped partition" },
  { key: "contract", header: "Contract version" },
  { key: "operations", header: "Allowed operations" },
  { key: "status", header: "Status" },
  { key: "evidence", header: "Readiness evidence" },
  { key: "updated", header: "Updated" },
];

function mono(value: string | null): ReactNode {
  return value === null ? null : <span className={MONO}>{value}</span>;
}

function connectionRows(rows: ReadonlyArray<ConnectionRowView>): RecordRow[] {
  return rows.map((row, index) => ({
    id: row.connectionUuid ?? `row-${String(index)}`,
    cells: {
      connection: mono(row.connectionUuid),
      site: mono(row.siteUuid),
      endpoint: row.mappedEndpoint,
      partition: mono(row.mappedPartition),
      contract: mono(row.contractVersion),
      operations: row.allowedOperations.recorded
        ? row.allowedOperations.values.length === 0
          ? "none"
          : row.allowedOperations.values.join(", ")
        : null,
      status: row.status,
      evidence: row.readinessEvidence.recorded ? (
        <pre className={EVIDENCE}>{row.readinessEvidence.raw}</pre>
      ) : null,
      updated: (
        <>
          <span className="block text-fg">{row.updatedBy}</span>
          <span className={`block ${MONO}`}>{row.updatedAt}</span>
        </>
      ),
    },
  }));
}

function ConnectionList({ rows }: { rows: ReadonlyArray<ConnectionRowView> }) {
  return (
    <Panel
      title="Marketing connections"
      eyebrow="Website Engine"
      meta={`${String(rows.length)} mapping${rows.length === 1 ? "" : "s"}`}
      className="mt-card"
    >
      <RecordTable
        caption="Marketing connection mappings of this site as the engine recorded them"
        columns={COLUMNS}
        rows={connectionRows(rows)}
      />
    </Panel>
  );
}

export default async function ConnectionsPage() {
  const session = await getSession();
  const screen = await requireScreenKind(session);
  if (screen.kind === "denied" || screen.kind === "unavailable") {
    return (
      <AvailabilityNotice
        code={screen.kind === "denied" ? "permission-denied" : "not-available"}
        detail={screen.reason}
      />
    );
  }
  return (
    <>
      <ScreenHeader
        eyebrow="Lead pilot"
        title="Connections"
        purpose="Tenant/site Marketing mappings with allowed operations, contract version and readiness evidence from the Engine, for the session's site. A site with no recorded mapping reads as not connected — a green indicator elsewhere is not proof of intake certification."
      />
      {await engineReadScreen({
        screen: "connections",
        session,
        read: (input) => readConnectionsView(input),
        render: (view) => <ConnectionList rows={view.rows} />,
      })}
    </>
  );
}
