import type { AssistantConfigSurfaceView } from "@/features/assistant/read";

/**
 * L4 — renderer for one assistant configuration version's plan §5.1 setup
 * fields, straight off the typed snapshot shapes. Missing optional fields
 * and list members render as "not recorded", never as zero or a fake value;
 * the §5.1 items the confirmed read surface does not carry render their
 * explicit gap notes so nothing looks available that is not.
 */
export function AssistantConfigSurfacePanel({ view }: { view: AssistantConfigSurfaceView }) {
  const heading = `Configuration version ${view.versionNo ?? "not recorded"}${
    view.status === null ? "" : ` — ${view.status}`
  }`;
  const byline = `${view.configVersionUuid ?? "Version UUID not recorded"}${
    view.approvedAt === null ? "" : ` · approved ${view.approvedAt}`
  }${view.approvedBy === null ? "" : ` by ${view.approvedBy}`}`;
  return (
    <section
      className="rounded-lg border border-border bg-surface-raised p-card"
      data-testid="assistant-config-surface"
    >
      <h2 className="text-body font-semibold text-fg">{heading}</h2>
      <p className="text-meta text-fg-muted">{byline}</p>
      <dl className="grid gap-control">
        <Field label="Approved public knowledge">
          {view.approvedKnowledge.recorded
            ? view.approvedKnowledge.raw
            : "Not recorded on this version."}
        </Field>
        <Field label="AI disclosure">
          {view.aiDisclosure.recorded ? view.aiDisclosure.raw : "Not recorded on this version."}
        </Field>
        <Field label="Supported locales">
          {view.supportedLocales.recorded
            ? view.supportedLocales.values.join(", ")
            : "Not recorded on this version."}
          {view.sourceLocale === null ? "" : ` (source locale: ${view.sourceLocale})`}
        </Field>
        <Field label="Minimal lead fields">
          {view.allowedLeadFields.recorded
            ? view.allowedLeadFields.values.join(", ")
            : "Not recorded on this version."}
        </Field>
        <Field label="Retention / contact policy">
          {view.retentionContactPolicy.consentPolicyVersion === null
            ? "Consent policy version not recorded on this version."
            : `Consent policy version ${view.retentionContactPolicy.consentPolicyVersion}`}
          {view.retentionContactPolicy.sessionExpiryPolicy.recorded
            ? ` · session expiry policy ${view.retentionContactPolicy.sessionExpiryPolicy.raw}`
            : " · session expiry policy not recorded."}
        </Field>
        <Field label="Model / provider terms">
          {view.modelProviderTerms.modelProvider === null &&
          view.modelProviderTerms.modelName === null &&
          view.modelProviderTerms.modelTermsVersion === null
            ? "Model/provider terms not recorded on this version."
            : [
                view.modelProviderTerms.modelProvider ?? "provider not recorded",
                view.modelProviderTerms.modelName ?? "model not recorded",
                view.modelProviderTerms.modelTermsVersion
                  ? `terms ${view.modelProviderTerms.modelTermsVersion}`
                  : "terms not recorded",
              ].join(" · ")}
        </Field>
        {view.missingFromSurface.map((gap) => (
          <Field key={gap.item} label={gap.item}>
            {gap.note}
          </Field>
        ))}
      </dl>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-control">
      <dt className="text-meta font-semibold text-fg-muted">{label}</dt>
      <dd className="text-body text-fg">{children}</dd>
    </div>
  );
}
