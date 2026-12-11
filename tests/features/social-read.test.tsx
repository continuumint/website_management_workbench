import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  FICTIONAL_SOCIAL_ACCOUNTS,
  FICTIONAL_SOCIAL_DRAFTS,
  FICTIONAL_SOCIAL_PUBLICATIONS,
  FICTIONAL_SOCIAL_VERSIONS,
  FixtureEngineTransport,
  ThrowingEngineTransport,
} from "../fixtures/engine-transport.fixture";
import {
  SOCIAL_PUBLICATION_DECISION_NOTE,
  linkedPlatformFor,
  platformLabelFor,
  publicationStateFor,
  readSocialAccountsView,
  readSocialPostDraftsView,
  readSocialPublicationsForVersion,
  readSocialVersionsForDraft,
} from "@/features/social/read";
import {
  SocialAccountsPanel,
  SocialPostDraftsPanel,
  SocialPostVersionsPanel,
  SocialPublicationsPanel,
} from "@/features/social/panels";
import { screenAvailability } from "@/lib/availability-mapping";
import type { AuthorizedScope } from "@/types/gateway";

const scope: AuthorizedScope = {
  status: "authorized",
  partitionId: "part-a",
  tenantUuid: "tenant-a",
  siteUuid: "site-fictional-0001",
  capabilities: [],
};

describe("readSocialPostDraftsView", () => {
  it("renders drafts with platform, body and media refs", async () => {
    const result = await readSocialPostDraftsView({
      scope,
      transport: new FixtureEngineTransport({ socialDrafts: FICTIONAL_SOCIAL_DRAFTS }),
    });
    expect(result.availability).toBeNull();
    expect(result.data?.returnedRows).toBe(1);
    expect(result.data?.rows[0]).toMatchObject({
      draftUuid: "draft-fictional-social-0001",
      platformLabel: "linkedin",
      body: "Fictional launch note: the winter release is live.",
      status: "draft",
    });
    expect(result.data?.rows[0]?.mediaRefs).toEqual({
      recorded: true,
      values: ["media-fictional-0001", "media-fictional-0002"],
    });
  });

  it("maps zero drafts after a successful authorized read to empty, and a transport failure to not-available", async () => {
    const empty = await readSocialPostDraftsView({
      scope,
      transport: new FixtureEngineTransport({ socialDrafts: [] }),
    });
    expect(empty.availability?.code).toBe("empty");
    expect(empty.data).toBeNull();
    const failing = await readSocialPostDraftsView({
      scope,
      transport: new ThrowingEngineTransport(),
    });
    expect(failing.availability?.code).toBe("not-available");
    expect(failing.data).toBeNull();
  });
});

describe("readSocialVersionsForDraft", () => {
  it("shows the frozen version's post hash and the draft it was created from", async () => {
    const result = await readSocialVersionsForDraft({
      scope,
      transport: new FixtureEngineTransport({ socialVersions: FICTIONAL_SOCIAL_VERSIONS }),
      draftUuid: "draft-fictional-social-0001",
    });
    expect(result.availability).toBeNull();
    expect(result.data?.draftUuid).toBe("draft-fictional-social-0001");
    expect(result.data?.returnedRows).toBe(1);
    expect(result.data?.rows[0]).toMatchObject({
      versionUuid: "version-fictional-social-0001",
      draftUuid: "draft-fictional-social-0001",
      postHash: "sha256-fictional-post-0001",
    });
  });

  it("maps a missing version list to empty", async () => {
    const result = await readSocialVersionsForDraft({
      scope,
      transport: new FixtureEngineTransport({}),
      draftUuid: "draft-fictional-social-0001",
    });
    expect(result.availability?.code).toBe("empty");
    expect(result.data).toBeNull();
  });
});

describe("readSocialPublicationsForVersion", () => {
  it("derives per-destination states independently: posted with providerRef, failed explicit, pending for the unknown outcome", async () => {
    const result = await readSocialPublicationsForVersion({
      scope,
      transport: new FixtureEngineTransport({
        socialPublications: FICTIONAL_SOCIAL_PUBLICATIONS,
      }),
      versionUuid: "version-fictional-social-0001",
    });
    expect(result.availability).toBeNull();
    expect(result.data?.returnedRows).toBe(3);
    const rows = result.data?.rows ?? [];
    const posted = rows.find((row) => row.destination === "linkedin");
    const pending = rows.find((row) => row.destination === "bluesky");
    const failed = rows.find((row) => row.destination === "x");
    expect(posted?.state).toEqual({
      kind: "posted",
      providerRef: "provider-post-fictional-0001",
    });
    expect(failed?.state).toEqual({ kind: "failed" });
    expect(pending?.state.kind).toBe("pending-reconciliation");
    if (pending?.state.kind !== "pending-reconciliation") return;
    expect(pending.state.reason).toContain("instead of declaring success or failure");
    expect(pending.reconciliation.raw).toBe(
      FICTIONAL_SOCIAL_PUBLICATIONS[1]?.reconciliation ?? null,
    );
    expect(pending.observationEvidence.recorded).toBe(true);
  });
});

describe("social platform constraint", () => {
  it("accepts only linkedin, x and bluesky as linked platforms", () => {
    expect(linkedPlatformFor("linkedin")).toBe("linkedin");
    expect(linkedPlatformFor("x")).toBe("x");
    expect(linkedPlatformFor("bluesky")).toBe("bluesky");
    expect(linkedPlatformFor("instagram")).toBeNull();
    expect(linkedPlatformFor("mastodon")).toBeNull();
    expect(linkedPlatformFor(null)).toBeNull();
  });

  it("labels an off-constraint platform as not one of the linked platforms, never as a platform row alone", () => {
    const label = platformLabelFor("mastodon");
    expect(label).toContain("not one of the linked platforms");
    expect(label).toContain("linkedin, x, bluesky");
    const html = renderToString(
      <SocialAccountsPanel
        view={{
          rows: FICTIONAL_SOCIAL_ACCOUNTS.map((row) => ({
            connectionUuid: row.connectionUuid,
            accountHandle: row.accountHandle,
            platformLabel: platformLabelFor(row.platform),
            status: row.status,
            credentialRefLabel:
              row.credentialRef === null
                ? "credential reference: not recorded"
                : `credential reference: ${row.credentialRef}`,
          })),
          returnedRows: FICTIONAL_SOCIAL_ACCOUNTS.length,
        }}
      />,
    );
    expect(html).toContain("mastodon (not one of the linked platforms: linkedin, x, bluesky)");
  });
});

describe("SocialPublicationsPanel", () => {
  const rows = FICTIONAL_SOCIAL_PUBLICATIONS.map((row) => {
    const state = publicationStateFor(row);
    return {
      publicationUuid: row.publicationUuid,
      destination: row.destination,
      platformLabel: platformLabelFor(row.platform),
      postHash: row.postHash,
      status: row.status,
      state,
      stateLabel:
        state.kind === "pending-reconciliation"
          ? "Pending reconciliation (not resolved)"
          : state.kind === "posted"
            ? "Posted"
            : "Failed",
      reconciliation: {
        recorded: row.reconciliation !== null,
        raw: row.reconciliation ?? null,
      },
      observationEvidence: {
        recorded: row.observationEvidence !== null,
        raw: row.observationEvidence ?? null,
      },
      completedAt: row.completedAt,
    };
  });
  const view = {
    versionUuid: "version-fictional-social-0001",
    rows,
    returnedRows: rows.length,
  };

  it("renders per-destination rows independently: one posted row does not alter the pending row", () => {
    const html = renderToString(
      <SocialPublicationsPanel view={view} authorizationNote={SOCIAL_PUBLICATION_DECISION_NOTE} />,
    );
    expect(html.split('data-publication-state="posted"').length - 1).toBe(1);
    expect(html.split('data-publication-state="pending-reconciliation"').length - 1).toBe(1);
    expect(html.split('data-publication-state="failed"').length - 1).toBe(1);
    expect(html.split('data-provider-ref="provider-post-fictional-0001"').length - 1).toBe(1);
    expect(html.split("durable providerRef").length - 1).toBe(1);
    expect(html.split("Pending reconciliation (not resolved)").length - 1).toBe(1);
    expect(html.split("Failed").length - 1).toBeGreaterThanOrEqual(1);
  });

  it("shows the pending reconciliation evidence verbatim with no success-lookalike and no retry affordance", () => {
    const html = renderToString(
      <SocialPublicationsPanel view={view} authorizationNote={SOCIAL_PUBLICATION_DECISION_NOTE} />,
    );
    expect(html).toContain('data-reconciliation-evidence="verbatim"');
    expect(html).toContain(
      '{&quot;fictional&quot;:true,&quot;note&quot;:&quot;fictional reconciliation evidence&quot;}',
    );
    expect(html).toContain(
      '{&quot;observation&quot;:&quot;fictional ambiguous provider response, kept verbatim&quot;}',
    );
    expect(html).toContain("instead of declaring success or failure");
    expect(html).not.toContain("<button");
    expect(html).not.toContain("<input");
    expect(html).not.toContain("Retry");
    expect(html.split("Posted").length - 1).toBe(1);
  });

  it("carries the authorization note as prose, not a control", () => {
    expect(SOCIAL_PUBLICATION_DECISION_NOTE).toContain("signed-in person");
    expect(SOCIAL_PUBLICATION_DECISION_NOTE).toContain("post hash");
    expect(SOCIAL_PUBLICATION_DECISION_NOTE).toContain("destination");
  });
});

describe("SocialPostVersionsPanel and SocialPostDraftsPanel", () => {
  it("renders the version post hash visibly with the draft lineage", () => {
    const html = renderToString(
      <SocialPostVersionsPanel
        view={{
          draftUuid: "draft-fictional-social-0001",
          rows: [
            {
              versionUuid: "version-fictional-social-0001",
              draftUuid: "draft-fictional-social-0001",
              platformLabel: "linkedin",
              body: "Fictional launch note: the winter release is live.",
              postHash: "sha256-fictional-post-0001",
              mediaRefs: { recorded: true, values: ["media-fictional-0001"] },
              createdAt: "2026-12-09T08:10:00Z",
            },
          ],
          returnedRows: 1,
        }}
      />,
    );
    expect(html).toContain("sha256-fictional-post-0001");
    expect(html).toContain("draft-fictional-social-0001");
    expect(html).toContain("created from draft draft-fictional-social-0001");
  });

  it("renders drafts without media refs honestly as not recorded", () => {
    const html = renderToString(
      <SocialPostDraftsPanel
        view={{
          rows: [
            {
              draftUuid: "draft-fictional-social-0002",
              platformLabel: "x",
              platformLinked: true,
              body: "Fictional body text",
              mediaRefs: { recorded: false, values: [] },
              status: "draft",
            },
          ],
          returnedRows: 1,
        }}
      />,
    );
    expect(html).toContain("not recorded");
  });
});

describe("readSocialAccountsView and SocialAccountsPanel", () => {
  it("renders accounts with handle and platform, credential reference as a label only", async () => {
    const result = await readSocialAccountsView({
      scope,
      transport: new FixtureEngineTransport({ socialAccounts: FICTIONAL_SOCIAL_ACCOUNTS }),
    });
    expect(result.availability).toBeNull();
    expect(result.data?.returnedRows).toBe(2);
    expect(result.data?.rows[0]).toMatchObject({
      accountHandle: "@fictional-example",
      platformLabel: "linkedin",
      credentialRefLabel: "credential reference: vault-credential-fictional-0001",
    });
    const html = renderToString(<SocialAccountsPanel view={result.data!} />);
    expect(html).toContain('data-credential-ref="label"');
    expect(html).toContain("credential reference: vault-credential-fictional-0001");
    expect(html).not.toContain("<input");
    expect(html).not.toContain("<button");
  });

  it("maps a transport failure to not-available", async () => {
    const result = await readSocialAccountsView({
      scope,
      transport: new ThrowingEngineTransport(),
    });
    expect(result.availability?.code).toBe("not-available");
    expect(result.data).toBeNull();
  });
});

describe("social screen wiring", () => {
  it("maps the pending gateway confirmation to blocked on social", () => {
    const resolved = screenAvailability("social", { kind: "gateway-confirmation-pending" });
    expect(resolved?.code).toBe("blocked");
    expect(resolved?.detail).toContain("Phase-0 gateway confirmation");
  });
});
