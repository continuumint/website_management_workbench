import { DescriptionList, type DescriptionItem } from "@/components/kit/description-list";
import { Panel } from "@/components/kit/panel";
import { StatePill } from "@/components/kit/state-pill";
import type { AssistantConfigSurfaceView } from "@/features/assistant/read";

/**
 * L4 — renderer for one assistant configuration version's plan §5.1 setup
 * fields, straight off the typed snapshot shapes. Missing optional fields
 * and list members render as "not recorded", never as zero or a fake value;
 * the §5.1 items the confirmed read surface does not carry render their
 * explicit gap notes so nothing looks available that is not.
 */
export function AssistantConfigSurfacePanel({ view }: { view: AssistantConfigSurfaceView }) {
  const items: ReadonlyArray<DescriptionItem> = [
    { term: "Version UUID", detail: view.configVersionUuid },
    { term: "Approved at", detail: view.approvedAt },
    { term: "Approved by", detail: view.approvedBy },
    {
      term: "Approved public knowledge",
      detail: view.approvedKnowledge.recorded
        ? view.approvedKnowledge.raw
        : "Not recorded on this version.",
    },
    {
      term: "AI disclosure",
      detail: view.aiDisclosure.recorded ? view.aiDisclosure.raw : "Not recorded on this version.",
    },
    {
      term: "Supported locales",
      detail: `${
        view.supportedLocales.recorded
          ? view.supportedLocales.values.join(", ")
          : "Not recorded on this version."
      }${view.sourceLocale === null ? "" : ` (source locale: ${view.sourceLocale})`}`,
    },
    {
      term: "Minimal lead fields",
      detail: view.allowedLeadFields.recorded
        ? view.allowedLeadFields.values.join(", ")
        : "Not recorded on this version.",
    },
    {
      term: "Retention / contact policy",
      detail: `${
        view.retentionContactPolicy.consentPolicyVersion === null
          ? "Consent policy version not recorded on this version."
          : `Consent policy version ${view.retentionContactPolicy.consentPolicyVersion}`
      }${
        view.retentionContactPolicy.sessionExpiryPolicy.recorded
          ? ` · session expiry policy ${view.retentionContactPolicy.sessionExpiryPolicy.raw}`
          : " · session expiry policy not recorded."
      }`,
    },
    {
      term: "Model / provider terms",
      detail:
        view.modelProviderTerms.modelProvider === null &&
        view.modelProviderTerms.modelName === null &&
        view.modelProviderTerms.modelTermsVersion === null
          ? "Model/provider terms not recorded on this version."
          : [
              view.modelProviderTerms.modelProvider ?? "provider not recorded",
              view.modelProviderTerms.modelName ?? "model not recorded",
              view.modelProviderTerms.modelTermsVersion
                ? `terms ${view.modelProviderTerms.modelTermsVersion}`
                : "terms not recorded",
            ].join(" · "),
    },
    ...view.missingFromSurface.map((gap) => ({ term: gap.item, detail: gap.note })),
  ];
  return (
    <div data-testid="assistant-config-surface">
      <Panel
        eyebrow="Assistant configuration"
        title={`Configuration version ${view.versionNo ?? "not recorded"}`}
        meta={<StatePill label={view.status ?? ""} tone="muted" />}
      >
        <DescriptionList items={items} />
      </Panel>
    </div>
  );
}
