import "server-only";

/**
 * L4, locales feature — server-side reads over the sealed data seam (W-05
 * preview, contract v0.5). Read paths only: the active translation policy
 * behind translationPolicyForSite and the generated artifacts behind
 * artifactList. No screen here dispatches a mutation; policy generation
 * stays an engine-side write this phase only reads the results of.
 */

import type { AuthorizedScope } from "@/types/gateway";
import type { EngineReadTransport } from "@/types/engine-transport";
import type { Artifact, TranslationPolicyVersion } from "@/gql/documents";
import { readEngineOperation } from "@/server/engine-read";
import type { FeatureRead } from "@/lib/read-outcome";
import {
  combineAvailabilities,
  engineOutcomeAvailability,
  recordedList,
} from "@/lib/read-outcome";
import { screenAvailability } from "@/lib/availability-mapping";

export type PolicyView = {
  policyUuid: string | null;
  version: number | null;
  status: string | null;
  requiredLocales: { recorded: boolean; values: readonly string[] };
  optionalLocales: { recorded: boolean; values: readonly string[] };
  /** Counts come from the engine's own fields, never recomputed here. */
  requiredLocaleCount: number | null;
  optionalLocaleCount: number | null;
  hasRequiredLocales: boolean | null;
  staleAfterHours: number | null;
  supersededByUuid: string | null;
  revision: number | null;
  updatedBy: string | null;
  updatedAt: string | null;
};

export type ArtifactRowView = {
  artifactUuid: string | null;
  kind: string | null;
  locale: string | null;
  contentHash: string | null;
  /** Provenance as "generated from" the engine lineage fields, verbatim uuids. */
  provenance: { recorded: boolean; label: string | null };
};

export type ArtifactsView = { rows: ReadonlyArray<ArtifactRowView>; returnedRows: number };

export type LocalesView = {
  /** `null` means the policy read did not return a record, honestly. */
  policy: PolicyView | null;
  artifacts: ArtifactsView | null;
};

export function policyViewFor(row: TranslationPolicyVersion): PolicyView {
  return {
    policyUuid: row.policyUuid,
    version: row.version,
    status: row.status,
    requiredLocales: recordedList(row.requiredLocales),
    optionalLocales: recordedList(row.optionalLocales),
    requiredLocaleCount: row.requiredLocaleCount,
    optionalLocaleCount: row.optionalLocaleCount,
    hasRequiredLocales: row.hasRequiredLocales,
    staleAfterHours: row.staleAfterHours,
    supersededByUuid: row.supersededByUuid,
    revision: row.revision,
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt,
  };
}

export function artifactViewFor(row: Artifact): ArtifactRowView {
  const parts: string[] = [];
  if (row.generatedFromPolicyUuid !== null) {
    parts.push(`policy ${row.generatedFromPolicyUuid}`);
  }
  if (row.generatedFromContentVersionUuids !== null) {
    parts.push(`content versions ${row.generatedFromContentVersionUuids.join(", ")}`);
  }
  const label = parts.length === 0 ? null : `generated from ${parts.join(" and ")}`;
  return {
    artifactUuid: row.artifactUuid,
    kind: row.kind,
    locale: row.locale,
    contentHash: row.contentHash,
    provenance: { recorded: label !== null, label },
  };
}

function emptyWhenNoRows(rows: ReadonlyArray<unknown> | null) {
  return rows === null || rows.length === 0
    ? screenAvailability("locales", { kind: "authorized-read-empty" })
    : null;
}

export async function readLocalesView(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
}): Promise<FeatureRead<LocalesView>> {
  const policyOutcome = await readEngineOperation(() =>
    input.transport.readTranslationPolicyForSite({ siteUuid: input.scope.siteUuid }),
  );
  const artifactsOutcome = await readEngineOperation(() =>
    input.transport.readArtifactList({ siteUuid: input.scope.siteUuid }),
  );

  // Each half maps its own outcome; the most severe state is the screen's.
  const policyAvailability =
    policyOutcome.status !== "content"
      ? engineOutcomeAvailability("locales", policyOutcome)
      : policyOutcome.data.translationPolicyForSite === null
        ? screenAvailability("locales", { kind: "authorized-read-empty" })
        : null;
  const artifactRows =
    artifactsOutcome.status === "content"
      ? artifactsOutcome.data.artifactList?.artifactList ?? null
      : null;
  const artifactsAvailability =
    artifactsOutcome.status !== "content"
      ? engineOutcomeAvailability("locales", artifactsOutcome)
      : emptyWhenNoRows(artifactRows);

  const policy = policyViewOr(policyOutcome.status === "content" ? policyOutcome.data : null);
  const artifacts =
    artifactRows === null
      ? null
      : { rows: artifactRows.map(artifactViewFor), returnedRows: artifactRows.length };

  return {
    availability: combineAvailabilities([policyAvailability, artifactsAvailability]),
    data: policy === null && artifacts === null ? null : { policy, artifacts },
  };
}

function policyViewOr(
  payload: { translationPolicyForSite: TranslationPolicyVersion | null } | null,
): PolicyView | null {
  if (payload === null || payload.translationPolicyForSite === null) return null;
  return policyViewFor(payload.translationPolicyForSite);
}
