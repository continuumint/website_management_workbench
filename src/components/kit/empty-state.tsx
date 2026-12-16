/**
 * L3 kit — empty state: a title and an explanation for a section that has
 * nothing to show. The caller supplies honest wording; the kit invents none.
 */
export function EmptyState({ title, explanation }: { title: string; explanation: string }) {
  return (
    <div className="rounded-card border border-dashed border-border bg-surface px-card py-card">
      <p className="text-title font-semibold text-fg">{title}</p>
      <p className="mt-tight max-w-prose text-body text-fg-muted">{explanation}</p>
    </div>
  );
}
