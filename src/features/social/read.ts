import "server-only";

/**
 * L4, social feature — server-side reads over the sealed data seam (W-07
 * preview, contract v0.7). Read paths only: post drafts, frozen versions
 * with the platform-bound post hash, the per-destination publications with
 * their reconciliation evidence, and account connections behind
 * socialPostDraftsBySite, socialPostVersionsByDraft,
 * socialPublicationsByVersion and socialAccountsBySite. No screen here
 * dispatches a mutation: publishing stays gated on the v0.3 decision flow
 * rendered as prose, and linking accounts is person-only by contract.
 */

import type { AuthorizedScope } from "@/types/gateway";
import type { EngineReadTransport } from "@/types/engine-transport";
import type {
  SocialAccountConnection,
  SocialPostDraft,
  SocialPostVersion,
  SocialPublication,
} from "@/gql/documents";
import { readEngineOperation } from "@/server/engine-read";
import {
  combineAvailabilities,
  engineOutcomeAvailability,
  recordedJson,
  recordedList,
  type FeatureRead,
} from "@/lib/read-outcome";

/**
 * The engine constrains the social platform to linkedin | x | bluesky and
 * answers anything else with CONFLICT. The read view cannot assume the
 * stored value satisfies the constraint, so off-constraint values render
 * as not one of the linked platforms instead of a plain platform label.
 */
export const SOCIAL_PLATFORMS = ["linkedin", "x", "bluesky"] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export function linkedPlatformFor(platform: string | null): SocialPlatform | null {
  if (platform === null) return null;
  return (SOCIAL_PLATFORMS as readonly string[]).includes(platform)
    ? (platform as SocialPlatform)
    : null;
}

export function platformLabelFor(platform: string | null): string {
  if (platform === null) return "not recorded";
  return linkedPlatformFor(platform) === null
    ? `${platform} (not one of the linked platforms: linkedin, x, bluesky)`
    : platform;
}

/**
 * Publication authorization is the existing v0.3 human decision: it binds
 * the subject hash AND the destination, recorded under the signed-in
 * person. Rendered as prose; this surface exposes no working control.
 */
export const SOCIAL_PUBLICATION_DECISION_NOTE =
  "Publishing waits on the recorded decision of the signed-in person, bound to the exact version post hash AND the destination; every destination publishes independently and this surface renders states and dispatches nothing.";

export type SocialDraftRowView = {
  draftUuid: string | null;
  platformLabel: string;
  platformLinked: boolean;
  body: string | null;
  mediaRefs: { recorded: boolean; values: readonly string[] };
  status: string | null;
};

export type SocialDraftsView = {
  rows: ReadonlyArray<SocialDraftRowView>;
  returnedRows: number;
};

function draftViewFor(row: SocialPostDraft): SocialDraftRowView {
  return {
    draftUuid: row.draftUuid,
    platformLabel: platformLabelFor(row.platform),
    platformLinked: linkedPlatformFor(row.platform) !== null,
    body: row.body,
    mediaRefs: recordedList(row.mediaRefs),
    status: row.status,
  };
}

export async function readSocialPostDraftsView(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
  vars?: { siteUuid?: string; pageNumber?: number; limit?: number };
}): Promise<FeatureRead<SocialDraftsView>> {
  const outcome = await readEngineOperation(() =>
    input.transport.readSocialPostDrafts(input.vars ?? {}),
  );
  if (outcome.status !== "content") {
    return { availability: engineOutcomeAvailability("social", outcome), data: null };
  }
  const listRows = outcome.data.socialPostDraftsBySite?.socialPostDraftList ?? null;
  if (listRows === null || listRows.length === 0) {
    return {
      availability: engineOutcomeAvailability("social", { status: "empty" }),
      data: null,
    };
  }
  const rows = listRows.map(draftViewFor);
  return { availability: null, data: { rows, returnedRows: rows.length } };
}

export type SocialVersionRowView = {
  versionUuid: string | null;
  draftUuid: string | null;
  platformLabel: string;
  body: string | null;
  postHash: string | null;
  mediaRefs: { recorded: boolean; values: readonly string[] };
  createdAt: string | null;
};

export type SocialVersionsView = {
  draftUuid: string;
  rows: ReadonlyArray<SocialVersionRowView>;
  returnedRows: number;
};

function versionViewFor(row: SocialPostVersion): SocialVersionRowView {
  return {
    versionUuid: row.versionUuid,
    draftUuid: row.draftUuid,
    platformLabel: platformLabelFor(row.platform),
    body: row.body,
    postHash: row.postHash,
    mediaRefs: recordedList(row.mediaRefs),
    createdAt: row.createdAt,
  };
}

export async function readSocialVersionsForDraft(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
  draftUuid: string;
  vars?: { pageNumber?: number; limit?: number };
}): Promise<FeatureRead<SocialVersionsView>> {
  const outcome = await readEngineOperation(() =>
    input.transport.readSocialPostVersions({
      draftUuid: input.draftUuid,
      ...(input.vars ?? {}),
    }),
  );
  if (outcome.status !== "content") {
    return { availability: engineOutcomeAvailability("social", outcome), data: null };
  }
  const listRows = outcome.data.socialPostVersionsByDraft?.socialPostVersionList ?? null;
  if (listRows === null || listRows.length === 0) {
    return {
      availability: engineOutcomeAvailability("social", { status: "empty" }),
      data: null,
    };
  }
  const rows = listRows.map(versionViewFor);
  return {
    availability: null,
    data: { draftUuid: input.draftUuid, rows, returnedRows: rows.length },
  };
}

/**
 * Publication states as the read surface shows them. The engine parks an
 * unknown provider outcome in `pending_reconciliation` and never auto-fails
 * it, so that state renders as pending with the recorded evidence and is
 * never presented as success or failure. `unconfirmed` covers a stored
 * posted claim without the durable providerRef the engine requires; it
 * renders without a confirmed-post look.
 */
export type SocialPublicationState =
  | { kind: "posted"; providerRef: string }
  | { kind: "failed" }
  | { kind: "pending-reconciliation"; reason: string }
  | { kind: "unconfirmed"; reason: string }
  | { kind: "unrecorded" };

const PENDING_RECONCILIATION_REASON =
  "The provider outcome was ambiguous; the engine parked it for reconciliation instead of declaring success or failure.";
const UNCONFIRMED_REASON =
  "The row records posted without a durable provider reference; the engine requires one, so this is shown without a confirmed-post state.";

export function publicationStateFor(row: SocialPublication): SocialPublicationState {
  if (row.status === "pending_reconciliation" || row.outcome === "unknown") {
    return { kind: "pending-reconciliation", reason: PENDING_RECONCILIATION_REASON };
  }
  if (row.status === "failed") return { kind: "failed" };
  if (row.status === "posted") {
    const providerRef = row.providerRefs?.find((entry) => entry !== "") ?? null;
    return providerRef === null
      ? { kind: "unconfirmed", reason: UNCONFIRMED_REASON }
      : { kind: "posted", providerRef };
  }
  return { kind: "unrecorded" };
}

export const SOCIAL_PUBLICATION_STATE_LABEL: Record<SocialPublicationState["kind"], string> = {
  posted: "Posted",
  failed: "Failed",
  "pending-reconciliation": "Pending reconciliation (not resolved)",
  unconfirmed: "Posted claim unconfirmed",
  unrecorded: "Not recorded",
};

export type SocialPublicationRowView = {
  publicationUuid: string | null;
  destination: string | null;
  platformLabel: string;
  postHash: string | null;
  status: string | null;
  state: SocialPublicationState;
  stateLabel: string;
  reconciliation: { recorded: boolean; raw: string | null };
  observationEvidence: { recorded: boolean; raw: string | null };
  completedAt: string | null;
};

export type SocialPublicationsView = {
  versionUuid: string;
  rows: ReadonlyArray<SocialPublicationRowView>;
  returnedRows: number;
};

function publicationViewFor(row: SocialPublication): SocialPublicationRowView {
  const state = publicationStateFor(row);
  return {
    publicationUuid: row.publicationUuid,
    destination: row.destination,
    platformLabel: platformLabelFor(row.platform),
    postHash: row.postHash,
    status: row.status,
    state,
    stateLabel: SOCIAL_PUBLICATION_STATE_LABEL[state.kind],
    reconciliation: recordedJson(row.reconciliation),
    observationEvidence: recordedJson(row.observationEvidence),
    completedAt: row.completedAt,
  };
}

export async function readSocialPublicationsForVersion(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
  versionUuid: string;
  vars?: { pageNumber?: number; limit?: number };
}): Promise<FeatureRead<SocialPublicationsView>> {
  const outcome = await readEngineOperation(() =>
    input.transport.readSocialPublications({
      versionUuid: input.versionUuid,
      ...(input.vars ?? {}),
    }),
  );
  if (outcome.status !== "content") {
    return { availability: engineOutcomeAvailability("social", outcome), data: null };
  }
  const listRows = outcome.data.socialPublicationsByVersion?.socialPublicationList ?? null;
  if (listRows === null || listRows.length === 0) {
    return {
      availability: engineOutcomeAvailability("social", { status: "empty" }),
      data: null,
    };
  }
  const rows = listRows.map(publicationViewFor);
  return {
    availability: null,
    data: { versionUuid: input.versionUuid, rows, returnedRows: rows.length },
  };
}

export type SocialAccountRowView = {
  connectionUuid: string | null;
  accountHandle: string | null;
  platformLabel: string;
  status: string | null;
  credentialRefLabel: string;
};

export type SocialAccountsView = {
  rows: ReadonlyArray<SocialAccountRowView>;
  returnedRows: number;
};

function accountViewFor(row: SocialAccountConnection): SocialAccountRowView {
  return {
    connectionUuid: row.connectionUuid,
    accountHandle: row.accountHandle,
    platformLabel: platformLabelFor(row.platform),
    status: row.status,
    credentialRefLabel:
      row.credentialRef === null
        ? "credential reference: not recorded"
        : `credential reference: ${row.credentialRef}`,
  };
}

export async function readSocialAccountsView(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
  vars?: { siteUuid?: string; pageNumber?: number; limit?: number };
}): Promise<FeatureRead<SocialAccountsView>> {
  const outcome = await readEngineOperation(() =>
    input.transport.readSocialAccounts(input.vars ?? {}),
  );
  if (outcome.status !== "content") {
    return { availability: engineOutcomeAvailability("social", outcome), data: null };
  }
  const listRows = outcome.data.socialAccountsBySite?.socialAccountConnectionList ?? null;
  if (listRows === null || listRows.length === 0) {
    return {
      availability: engineOutcomeAvailability("social", { status: "empty" }),
      data: null,
    };
  }
  const rows = listRows.map(accountViewFor);
  return { availability: null, data: { rows, returnedRows: rows.length } };
}

export type SocialView = {
  drafts: SocialDraftsView;
  accounts: SocialAccountsView;
};

/**
 * The social-screen view as the index page shows it: the post drafts and
 * the connected accounts of the site. Per-draft versions and per-version
 * publications hang off a chosen draft/version and stay on a future
 * subpage; this page only renders the top-level lists.
 */
export async function readSocialView(input: {
  scope: AuthorizedScope;
  transport: EngineReadTransport;
}): Promise<FeatureRead<SocialView>> {
  const [draftsRead, accountsRead] = await Promise.all([
    readSocialPostDraftsView(input),
    readSocialAccountsView(input),
  ]);
  if (draftsRead.data === null) {
    return { availability: draftsRead.availability, data: null };
  }
  if (accountsRead.data === null) {
    return { availability: accountsRead.availability, data: null };
  }
  return {
    availability: combineAvailabilities([
      draftsRead.availability,
      accountsRead.availability,
    ]),
    data: { drafts: draftsRead.data, accounts: accountsRead.data },
  };
}
