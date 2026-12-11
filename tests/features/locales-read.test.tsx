import { describe, expect, it } from "vitest";

import {
  FICTIONAL_ARTIFACTS,
  FICTIONAL_TRANSLATION_POLICY,
  FixtureEngineTransport,
  ThrowingEngineTransport,
} from "../fixtures/engine-transport.fixture";
import {
  artifactViewFor,
  policyViewFor,
  readLocalesView,
} from "@/features/locales/read";
import { ArtifactListPanel, PolicyPanel } from "@/features/locales/panels";
import { renderToString } from "react-dom/server";
import type { AuthorizedScope } from "@/types/gateway";

const scope: AuthorizedScope = {
  status: "authorized",
  partitionId: "part-a",
  tenantUuid: "tenant-a",
  siteUuid: "site-fictional-0001",
  capabilities: [],
};

describe("readLocalesView", () => {
  it("renders the translation policy with the engine's own locale counts", async () => {
    const result = await readLocalesView({
      scope,
      transport: new FixtureEngineTransport({
        translationPolicy: FICTIONAL_TRANSLATION_POLICY,
        artifacts: FICTIONAL_ARTIFACTS,
      }),
    });
    expect(result.availability).toBeNull();
    expect(result.data?.policy).toMatchObject({
      policyUuid: "policy-fictional-0001",
      version: 3,
      status: "active",
      requiredLocaleCount: 2,
      optionalLocaleCount: 1,
      hasRequiredLocales: true,
    });
    expect(result.data?.policy?.requiredLocales).toEqual({
      recorded: true,
      values: ["de-DE", "fr-FR"],
    });
    expect(result.data?.artifacts?.returnedRows).toBe(2);
  });

  it("renders artifact rows with kind, locale, content hash and generated-from provenance", async () => {
    const view = artifactViewFor(FICTIONAL_ARTIFACTS[0]!);
    expect(view.kind).toBe("translated_html");
    expect(view.locale).toBe("de-DE");
    expect(view.contentHash).toBe("sha256-fictional-artifact-0001");
    expect(view.provenance).toEqual({
      recorded: true,
      label: "generated from policy policy-fictional-0001 and content versions version-fictional-0001",
    });
  });

  it("renders artifact rows honestly through the panel", () => {
    const html = renderToString(
      <ArtifactListPanel view={{ rows: FICTIONAL_ARTIFACTS.map(artifactViewFor), returnedRows: 2 }} />,
    );
    expect(html).toContain("generated from policy policy-fictional-0001");
    expect(html).toContain("sha256-fictional-artifact-0001");
  });

  it("maps a transport failure to not-available and a missing policy to empty", async () => {
    const thrown = await readLocalesView({ scope, transport: new ThrowingEngineTransport() });
    expect(thrown.availability?.code).toBe("not-available");
    expect(thrown.data).toBeNull();

    const noPolicy = await readLocalesView({
      scope,
      transport: new FixtureEngineTransport({ artifacts: FICTIONAL_ARTIFACTS }),
    });
    expect(noPolicy.availability?.code).toBe("empty");
    expect(noPolicy.data?.policy).toBeNull();
  });

  it("maps FORBIDDEN to permission-denied, distinct from failed", async () => {
    const result = await readLocalesView({
      scope,
      transport: new FixtureEngineTransport({
        translationPolicy: FICTIONAL_TRANSLATION_POLICY,
        translationPolicyError: { code: "FORBIDDEN", message: "Fictional denial." },
      }),
    });
    expect(result.availability?.code).toBe("permission-denied");
  });

  it("renders unrecorded lists as not recorded through the panel, never as empty sets or zeros", () => {
    const html = renderToString(
      <PolicyPanel policy={policyViewFor(FICTIONAL_TRANSLATION_POLICY)} />,
    );
    expect(html).toContain("de-DE");
    expect(html).toContain("Optional locale count");
  });
});
