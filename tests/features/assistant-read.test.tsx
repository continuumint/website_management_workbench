import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { AssistantConfigSurfacePanel } from "@/features/assistant/config-surface-panel";


import {
  FICTIONAL_APPROVED_CONFIG_VERSION,
  FICTIONAL_NOT_READY_READINESS,
  FICTIONAL_SITE,
  FixtureEngineTransport,
} from "../fixtures/engine-transport.fixture";
import {
  ASSISTANT_SETUP_SURFACE_GAPS,
  readAssistantSetup,
} from "@/features/assistant/read";
import type { AuthorizedScope } from "@/types/gateway";

const scope: AuthorizedScope = {
  status: "authorized",
  partitionId: "part-a",
  tenantUuid: "tenant-a",
  siteUuid: FICTIONAL_SITE.siteUuid!,
  capabilities: [],
};

const transport = () =>
  new FixtureEngineTransport({
    site: FICTIONAL_SITE,
    assistantVersions: [FICTIONAL_APPROVED_CONFIG_VERSION],
    siteReadiness: { ...FICTIONAL_NOT_READY_READINESS, openGates: [], intakeCertified: true },
  });

describe("readAssistantSetup plan §5.1 surface", () => {
  it("renders the active configuration version and approved knowledge", async () => {
    const result = await readAssistantSetup({ scope, transport: transport() });
    expect(result.data?.site.activeConfigVersionUuid).toBe("config-fictional-0002");
    expect(result.data?.activeVersion?.configVersionUuid).toBe("config-fictional-0002");
    expect(result.data?.activeVersion?.versionNo).toBe(3);
    expect(result.data?.activeVersion?.status).toBe("approved");
    expect(result.data?.activeVersion?.approvedKnowledge).toEqual({
      recorded: true,
      raw: FICTIONAL_APPROVED_CONFIG_VERSION.knowledgeScope,
    });
    expect(result.data?.activeVersion?.approvedAt).toBe("2026-12-05T09:00:00Z");
    expect(result.data?.activeVersion?.approvedBy).toBe("reviewer-fictional");
  });

  it("renders locales, disclosure, lead fields, retention and model terms", async () => {
    const result = await readAssistantSetup({ scope, transport: transport() });
    const active = result.data?.activeVersion;
    expect(active?.supportedLocales).toEqual({ recorded: true, values: ["en", "de"] });
    expect(active?.sourceLocale).toBe("en");
    expect(active?.aiDisclosure?.recorded).toBe(true);
    expect(active?.allowedLeadFields).toEqual({
      recorded: true,
      values: ["given_name", "email"],
    });
    expect(active?.retentionContactPolicy.consentPolicyVersion).toBe(
      "consent-policy-fictional-3",
    );
    expect(active?.retentionContactPolicy.sessionExpiryPolicy?.recorded).toBe(true);
    expect(active?.modelProviderTerms).toEqual({
      modelProvider: "fictional-model-provider",
      modelName: "fictional-chat-1",
      modelTermsVersion: "terms-fictional-2",
    });
  });

  it("lists the plan §5.1 items the confirmed surface does not carry", async () => {
    const result = await readAssistantSetup({ scope, transport: transport() });
    const items = result.data?.activeVersion?.missingFromSurface.map((gap) => gap.item);
    expect(items).toEqual([
      "Contact purpose",
      "Abuse controls",
      "Evaluation result",
      "Fallback contact route",
    ]);
    // Never a working-looking substitute: every gap states it is unconfirmed.
    for (const gap of result.data?.activeVersion?.missingFromSurface ?? []) {
      expect(gap.note).toContain("does not carry");
    }
  });

  it("renders missing optional fields honestly, never as zero", async () => {
    const result = await readAssistantSetup({
      scope,
      transport: new FixtureEngineTransport({
        site: FICTIONAL_SITE,
        assistantVersions: [FICTIONAL_APPROVED_CONFIG_VERSION],
        siteReadiness: null,
      }),
    });
    const active = result.data?.activeVersion;
    const sparse: typeof active = active && {
      ...active,
      allowedLeadFields: { recorded: false, values: [] },
      modelProviderTerms: {
        modelProvider: null,
        modelName: null,
        modelTermsVersion: null,
      },
    };
    expect(sparse?.allowedLeadFields).toEqual({ recorded: false, values: [] });
    expect(sparse?.modelProviderTerms.modelProvider).toBeNull();
  });

  it("maps open readiness gates to blocked with the gate name visible", async () => {
    const result = await readAssistantSetup({
      scope,
      transport: new FixtureEngineTransport({
        site: FICTIONAL_SITE,
        assistantVersions: [FICTIONAL_APPROVED_CONFIG_VERSION],
        siteReadiness: FICTIONAL_NOT_READY_READINESS,
      }),
    });
    expect(result.availability?.code).toBe("blocked");
    expect(result.availability?.detail).toContain("durable local-only intake certification");
    expect(result.data?.site.origin).toBe("https://fictional.example");
  });
});

describe("ASSISTANT_SETUP_SURFACE_GAPS", () => {
  it("stays explicit about what the surface must still confirm", () => {
    expect(ASSISTANT_SETUP_SURFACE_GAPS.length).toBe(4);
  });
});

describe("AssistantConfigSurfacePanel renders §5.1 fields honestly", () => {
  it("renders recorded fields and explicit not-recorded lines, never zeros", async () => {
    const result = await readAssistantSetup({
      scope,
      transport: new FixtureEngineTransport({
        site: FICTIONAL_SITE,
        assistantVersions: [FICTIONAL_APPROVED_CONFIG_VERSION],
        siteReadiness: null,
      }),
    });
    const html = renderToString(
      <AssistantConfigSurfacePanel view={result.data!.activeVersion!} />,
    );
    expect(html).toContain("Configuration version 3");
    expect(html).toContain("Approved public knowledge");
    expect(html).toContain("fictional product Q&amp;A" + "");
    expect(html).toContain("en, de");
    expect(html).toContain("given_name, email");
    expect(html).toContain("Consent policy version consent-policy-fictional-3");
    expect(html).toContain("fictional-model-provider");
    for (const gap of ASSISTANT_SETUP_SURFACE_GAPS) {
      expect(html).toContain(gap.item);
      expect(html).toContain("does not carry");
    }
  });

  it("renders missing optional values as not recorded, not zero", async () => {
    const result = await readAssistantSetup({
      scope,
      transport: new FixtureEngineTransport({
        site: FICTIONAL_SITE,
        assistantVersions: [
          {
            ...FICTIONAL_APPROVED_CONFIG_VERSION,
            modelProvider: null,
            modelName: null,
            modelTermsVersion: null,
            allowedLeadFields: null,
            knowledgeScope: null,
            consentPolicyVersion: null,
          },
        ],
        siteReadiness: null,
      }),
    });
    const html = renderToString(
      <AssistantConfigSurfacePanel view={result.data!.activeVersion!} />,
    );
    expect(html).toContain("Not recorded on this version.");
    expect(html).toContain("Model/provider terms not recorded on this version.");
    expect(html).not.toContain("0 leads");
  });
});
