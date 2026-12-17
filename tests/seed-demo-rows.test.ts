import { execFileSync } from "node:child_process";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

/**
 * The live screens read the demo dataset that
 * website_management_engine/scripts/seed_demo.py writes. The seed's row
 * builders are pure Python (no database touch), so this suite imports
 * them through the interpreter and checks the generated rows: the
 * shapes the engine reads resolve, and the foreign keys that tie them
 * to the demo site.
 */
const SEED_SCRIPT = path.resolve(
  import.meta.dirname,
  "../../website_management_engine/scripts/seed_demo.py",
);
const PARTITION = "wme-local#da6f19e2-d4fe-4de3-9d9d-27fa013efd87";
const TENANT = "6429d1d5f92a49f8a1fcf5f78bba6de8";
const HEX64 = /^[0-9a-f]{64}$/;

type Row = Record<string, unknown>;
type Rows = Record<string, Row[]>;

function row(rows: Rows, table: string, index = 0): Row {
  const tableRows = rows[table];
  if (!tableRows) throw new Error(`seed returned no ${table} rows`);
  const found = tableRows[index];
  if (!found) throw new Error(`seed returned no ${table}[${index}] row`);
  return found;
}

function buildRows(): Rows {
  const script = [
    "import importlib.util, json, sys",
    'spec = importlib.util.spec_from_file_location("seed_demo", sys.argv[1])',
    "module = importlib.util.module_from_spec(spec)",
    "spec.loader.exec_module(module)",
    "print(json.dumps(module.build_demo_rows(sys.argv[2], sys.argv[3]), default=str))",
  ].join("\n");
  const stdout = execFileSync(
    process.env.PYTHON || "python",
    ["-c", script, SEED_SCRIPT, PARTITION, TENANT],
    { encoding: "utf8", timeout: 60_000 },
  );
  return JSON.parse(stdout) as Rows;
}

describe("engine demo seed rows", () => {
  let rows: Rows;

  beforeAll(() => {
    rows = buildRows();
  }, 60_000);

  it("builds the demo dataset for one tenant partition without a database", () => {
    const site = row(rows, "sites");
    expect(site.partition_key).toBe(PARTITION);
    expect(site.tenant_uuid).toBe(TENANT);
    expect(site.origin).toBe("https://demo.example.test");
    expect(site.source_locale).toBe("en-US");
    expect(site.allowed_locales).toEqual(["en-US", "fr-FR"]);

    const versions = rows.assistant_config_versions ?? [];
    const active = versions.find((version) => version.status === "active");
    const draft = versions.find((version) => version.status === "draft");
    expect(active?.config_version_uuid).toBe(site.active_config_version_uuid);
    expect(active?.model_provider).toBe("openai");
    expect(active?.model_name).toBe("gpt-6.2");
    expect(draft?.version_no).toBe(2);
    expect(draft?.approved_at).toBeNull();

    const connection = row(rows, "marketing_connections");
    expect(connection.status).toBe("active");
    const handoff = row(rows, "lead_handoffs");
    expect(handoff.site_uuid).toBe(site.site_uuid);
    expect(handoff.marketing_connection_uuid).toBe(connection.connection_uuid);
    expect(handoff.session_uuid).toBe(row(rows, "assistant_sessions").session_uuid);
    expect(handoff.confirmed_payload_hmac).toMatch(HEX64);

    const documents = rows.content_documents ?? [];
    expect(documents.map((document) => document.slug)).toEqual(["home", "pricing", "about"]);
    const homeVersions = (rows.content_versions ?? []).filter(
      (version) => version.document_uuid === documents[0]?.document_uuid,
    );
    expect(homeVersions.map((version) => version.version_no)).toEqual([1, 2]);
    expect(new Set(homeVersions.map((version) => version.content_hash)).size).toBe(2);

    const request = row(rows, "decision_requests");
    const homeDraft = homeVersions.find((version) => version.version_no === 2);
    expect(request.status).toBe("pending");
    expect(request.subject_uuid).toBe(homeDraft?.version_uuid);
    expect(request.subject_hash).toBe(homeDraft?.content_hash);

    const manifest = row(rows, "release_manifests");
    expect(manifest.status).toBe("frozen");
    expect(manifest.item_count).toBe(2);
    expect(rows.release_items?.map((item) => item.manifest_uuid)).toEqual([
      manifest.manifest_uuid,
      manifest.manifest_uuid,
    ]);
    const releasedHashes = new Set(
      (rows.content_versions ?? []).map((version) => version.content_hash),
    );
    expect(
      (rows.release_items ?? []).every((item) => releasedHashes.has(String(item.subject_hash))),
    ).toBe(true);

    const policy = row(rows, "translation_policy_versions");
    expect(policy.status).toBe("current");
    expect(policy.required_locales).toEqual(["en-US"]);
    expect(policy.optional_locales).toEqual(["fr-FR"]);
    expect(row(rows, "artifacts").generated_from_policy_uuid).toBe(policy.policy_uuid);

    const analytics = row(rows, "analytics_connections");
    expect(analytics.source).toBe("ga4");
    expect(row(rows, "metrics_snapshots").analytics_connection_uuid).toBe(analytics.connection_uuid);

    const insights = row(rows, "content_insights");
    const proposal = row(rows, "enhancement_proposals");
    expect(proposal.insight_uuid).toBe(insights.insight_uuid);
    expect(proposal.status).toBe("proposed");
    expect((rows.geo_observations ?? []).map((observation) => observation.status)).toEqual([
      "cited",
      "not-observed",
    ]);

    const socialDraft = row(rows, "social_post_drafts");
    const socialVersion = row(rows, "social_post_versions");
    const publication = row(rows, "social_publications");
    expect(socialDraft.platform).toBe("linkedin");
    expect(socialVersion.draft_uuid).toBe(socialDraft.draft_uuid);
    expect(socialVersion.post_hash).toMatch(HEX64);
    expect(publication.version_uuid).toBe(socialVersion.version_uuid);
    expect(publication.status).toBe("pending_reconciliation");
    expect(publication.post_hash).toBe(socialVersion.post_hash);
  });

  it("scopes every row to the tenant partition and the demo site", () => {
    const siteUuid = row(rows, "sites").site_uuid;

    for (const [table, tableRows] of Object.entries(rows)) {
      for (const entry of tableRows) {
        expect(entry.partition_key, `${table} partition`).toBe(PARTITION);
        if ("site_uuid" in entry) {
          expect(entry.site_uuid, `${table} site`).toBe(siteUuid);
        }
      }
    }
  });
});
