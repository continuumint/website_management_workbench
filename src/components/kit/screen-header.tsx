/**
 * L3 kit — screen header: mono eyebrow (the navigation group), the page's h1,
 * a one-line purpose and an optional mono note.
 */
export function ScreenHeader({
  eyebrow,
  title,
  purpose,
  note,
}: {
  eyebrow: string;
  title: string;
  purpose: string;
  note?: string;
}) {
  return (
    <header className="flex flex-col gap-tight">
      <p className="font-mono text-meta uppercase text-fg-muted">{eyebrow}</p>
      <h1 className="text-display font-semibold text-fg">{title}</h1>
      {note ? <p className="font-mono text-meta text-fg-muted">{note}</p> : null}
      <p className="max-w-prose text-body text-fg">{purpose}</p>
    </header>
  );
}
