import { Panel } from "@/components/kit/panel";
import { RecordTable, type RecordColumn, type RecordRow } from "@/components/kit/record-table";
import { StatePill, type PillTone } from "@/components/kit/state-pill";
import {
  type SocialAccountRowView,
  type SocialAccountsView,
  type SocialDraftRowView,
  type SocialDraftsView,
  type SocialPublicationRowView,
  type SocialPublicationState,
  type SocialPublicationsView,
  type SocialVersionRowView,
  type SocialVersionsView,
} from "@/features/social/read";

/**
 * L4 — renderers for the W-07 preview social reads (post drafts, frozen
 * versions, per-destination publications, account connections). Read
 * paths only. Per-destination publication rows stay independent: a posted
 * row never changes another destination's row. A pending-reconciliation
 * row renders its own explicit state with the engine's evidence verbatim
 * and offers no retry control; a failed row renders failed explicitly;
 * credential references render as reference labels, never as values to act
 * on. Each read is a titled panel over a record table; the table renders a
 * missing cell as not recorded.
 */

const DRAFT_COLUMNS: ReadonlyArray<RecordColumn> = [
  { key: "draft", header: "Draft" },
  { key: "platform", header: "Platform" },
  { key: "body", header: "Body" },
  { key: "mediaRefs", header: "Media refs" },
  { key: "status", header: "Status" },
];

const VERSION_COLUMNS: ReadonlyArray<RecordColumn> = [
  { key: "version", header: "Version" },
  { key: "draft", header: "Created from draft" },
  { key: "platform", header: "Platform" },
  { key: "postHash", header: "Post hash" },
  { key: "mediaRefs", header: "Media refs" },
  { key: "createdAt", header: "Created" },
];

const PUBLICATION_COLUMNS: ReadonlyArray<RecordColumn> = [
  { key: "publication", header: "Publication" },
  { key: "destination", header: "Destination" },
  { key: "platform", header: "Platform" },
  { key: "postHash", header: "Post hash" },
  { key: "state", header: "State" },
  { key: "completedAt", header: "Completed" },
];

const ACCOUNT_COLUMNS: ReadonlyArray<RecordColumn> = [
  { key: "account", header: "Account" },
  { key: "platform", header: "Platform" },
  { key: "status", header: "Status" },
  { key: "credentialRef", header: "Credential reference" },
];

/* Only a posted row with a durable providerRef gets the success tone; an
   unconfirmed posted claim stays muted, pending reconciliation stays warn. */
const PILL_TONE_FOR_STATE: Record<SocialPublicationState["kind"], PillTone> = {
  posted: "success",
  failed: "danger",
  "pending-reconciliation": "warn",
  unconfirmed: "muted",
  unrecorded: "muted",
};

function draftRow(row: SocialDraftRowView, index: number): RecordRow {
  return {
    id: row.draftUuid ?? `row-${String(index)}`,
    cells: {
      draft: row.draftUuid,
      platform: row.platformLabel,
      body: row.body,
      mediaRefs: row.mediaRefs.recorded ? row.mediaRefs.values.join(", ") : null,
      status: row.status,
    },
  };
}

function versionRow(row: SocialVersionRowView, index: number): RecordRow {
  return {
    id: row.versionUuid ?? `row-${String(index)}`,
    cells: {
      version: row.versionUuid,
      draft: row.draftUuid,
      platform: row.platformLabel,
      postHash: row.postHash,
      mediaRefs: row.mediaRefs.recorded ? row.mediaRefs.values.join(", ") : null,
      createdAt: row.createdAt,
    },
  };
}

function accountRow(row: SocialAccountRowView, index: number): RecordRow {
  return {
    id: row.connectionUuid ?? `row-${String(index)}`,
    cells: {
      account: row.accountHandle,
      platform: row.platformLabel,
      status: row.status,
      credentialRef: <span data-credential-ref="label">{row.credentialRefLabel}</span>,
    },
  };
}

function PublicationStateDetail({ row }: { row: SocialPublicationRowView }) {
  const state = row.state;
  if (state.kind === "posted") {
    return (
      <p data-posted="true" data-provider-ref={state.providerRef}>
        {`durable providerRef ${state.providerRef}`}
      </p>
    );
  }
  if (state.kind === "pending-reconciliation") {
    return (
      <div data-pending-reconciliation="true" className="flex max-w-prose flex-col gap-tight">
        <p className="text-body text-fg">{state.reason}</p>
        {row.reconciliation.recorded ? (
          <p data-reconciliation-evidence="verbatim" className="font-mono text-meta text-fg-muted">
            {row.reconciliation.raw}
          </p>
        ) : null}
        {row.observationEvidence.recorded ? (
          <p data-observation-evidence="verbatim" className="font-mono text-meta text-fg-muted">
            {row.observationEvidence.raw}
          </p>
        ) : null}
      </div>
    );
  }
  if (state.kind === "unconfirmed") {
    return (
      <p data-state="unconfirmed" className="max-w-prose text-body text-fg">
        {state.reason}
      </p>
    );
  }
  return null;
}

function publicationRow(row: SocialPublicationRowView, index: number): RecordRow {
  return {
    id: row.publicationUuid ?? `row-${String(index)}`,
    cells: {
      publication: row.publicationUuid,
      destination: row.destination,
      platform: row.platformLabel,
      postHash: row.postHash,
      state: (
        <div
          data-publication-uuid={row.publicationUuid ?? undefined}
          data-publication-state={row.state.kind}
          data-state={row.state.kind}
          className="flex flex-col gap-tight"
        >
          <StatePill label={row.stateLabel} tone={PILL_TONE_FOR_STATE[row.state.kind]} />
          <PublicationStateDetail row={row} />
        </div>
      ),
      completedAt: row.completedAt,
    },
  };
}

export function SocialPostDraftsPanel({ view }: { view: SocialDraftsView }) {
  const caption = `${view.returnedRows} draft${view.returnedRows === 1 ? "" : "s"} returned by the authorized read.`;
  return (
    <div data-testid="social-drafts">
      <Panel title="Post drafts">
        <RecordTable caption={caption} columns={DRAFT_COLUMNS} rows={view.rows.map(draftRow)} />
      </Panel>
    </div>
  );
}

export function SocialPostVersionsPanel({ view }: { view: SocialVersionsView }) {
  const caption = `${view.returnedRows} frozen version${view.returnedRows === 1 ? "" : "s"} created from draft ${view.draftUuid}.`;
  return (
    <div data-testid="social-versions">
      <Panel title="Frozen versions">
        <RecordTable caption={caption} columns={VERSION_COLUMNS} rows={view.rows.map(versionRow)} />
      </Panel>
    </div>
  );
}

export function SocialPublicationsPanel({
  view,
  authorizationNote,
}: {
  view: SocialPublicationsView;
  authorizationNote: string;
}) {
  const caption = `${view.returnedRows} publication${view.returnedRows === 1 ? "" : "s"} recorded for version ${view.versionUuid}, one row per destination with independent states.`;
  return (
    <div data-testid="social-publications">
      <Panel title="Publications">
        <p className="mb-card max-w-prose text-body text-fg-muted">{authorizationNote}</p>
        <RecordTable
          caption={caption}
          columns={PUBLICATION_COLUMNS}
          rows={view.rows.map(publicationRow)}
        />
      </Panel>
    </div>
  );
}

export function SocialAccountsPanel({ view }: { view: SocialAccountsView }) {
  const caption = `${view.returnedRows} account connection${view.returnedRows === 1 ? "" : "s"} returned by the authorized read.`;
  return (
    <div data-testid="social-accounts">
      <Panel title="Account connections">
        <RecordTable caption={caption} columns={ACCOUNT_COLUMNS} rows={view.rows.map(accountRow)} />
      </Panel>
    </div>
  );
}
