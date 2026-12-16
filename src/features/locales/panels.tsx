import { DescriptionList } from "@/components/kit/description-list";
import { Panel } from "@/components/kit/panel";
import { RecordTable, type RecordColumn } from "@/components/kit/record-table";
import {
  type ArtifactRowView,
  type ArtifactsView,
  type PolicyView,
} from "@/features/locales/read";

/**
 * L4 — renderers for the W-05 preview locales reads (translation policy,
 * generated artifacts). Read paths only: counts come from the engine's own
 * fields, locale lists render "not recorded" when the engine returned null,
 * and nothing here derives an aggregate the engine did not provide.
 */

const ARTIFACT_COLUMNS: ReadonlyArray<RecordColumn> = [
  { key: "artifact", header: "Artifact" },
  { key: "kind", header: "Kind" },
  { key: "locale", header: "Locale" },
  { key: "hash", header: "Content hash" },
  { key: "provenance", header: "Provenance" },
];

/* A recorded empty list is an engine fact, so it renders empty; the kit reads
   a bare "" as a missing value, hence the ReactNode. A null field stays null
   and renders "not recorded". */
function localeList(list: { recorded: boolean; values: readonly string[] }) {
  return list.recorded ? <>{list.values.join(", ")}</> : null;
}

export function PolicyPanel({ policy }: { policy: PolicyView }) {
  return (
    <div data-testid="locales-policy">
      <Panel
        title={`Translation policy ${policy.version ?? "not recorded"} for the scoped site.`}
        className="max-w-prose"
      >
        <DescriptionList
          items={[
            { term: "Policy", detail: policy.policyUuid },
            { term: "Status", detail: policy.status },
            { term: "Required locales", detail: localeList(policy.requiredLocales) },
            { term: "Required locale count", detail: policy.requiredLocaleCount },
            { term: "Optional locales", detail: localeList(policy.optionalLocales) },
            { term: "Optional locale count", detail: policy.optionalLocaleCount },
            { term: "Stale after", detail: policy.staleAfterHours },
            { term: "Superseded by", detail: policy.supersededByUuid ?? "not superseded" },
          ]}
        />
      </Panel>
    </div>
  );
}

export function ArtifactListPanel({ view }: { view: ArtifactsView }) {
  const caption = `${view.returnedRows} artifact${view.returnedRows === 1 ? "" : "s"} returned by the authorized read.`;
  return (
    <div data-testid="locales-artifacts">
      <Panel title="Generated artifacts">
        <RecordTable
          caption={caption}
          columns={ARTIFACT_COLUMNS}
          rows={view.rows.map((row: ArtifactRowView, index: number) => ({
            id: row.artifactUuid ?? `row-${String(index)}`,
            cells: {
              artifact: row.artifactUuid,
              kind: row.kind,
              locale: row.locale,
              hash: row.contentHash,
              provenance: row.provenance.recorded ? row.provenance.label : null,
            },
          }))}
        />
      </Panel>
    </div>
  );
}
