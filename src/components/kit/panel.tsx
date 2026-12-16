import type { ReactNode } from "react";

/**
 * L3 kit — panel: a titled raised surface with an optional mono eyebrow and
 * right-aligned metadata, the building block of every screen section.
 */
export function Panel({
  title,
  eyebrow,
  meta,
  children,
  className = "",
}: {
  title: ReactNode;
  eyebrow?: string;
  meta?: ReactNode;
  children: ReactNode;
  /** Extra utilities on the section, e.g. mt-card or max-w-prose. */
  className?: string;
}) {
  return (
    <section className={`min-w-0 rounded-card border border-border bg-surface-raised ${className}`}>
      <header className="flex flex-wrap items-baseline gap-x-control gap-y-tight border-b border-border px-card py-control">
        <div className="min-w-0">
          {eyebrow ? (
            <p className="font-mono text-meta uppercase text-fg-muted">{eyebrow}</p>
          ) : null}
          <h2 className="text-title font-semibold text-fg">{title}</h2>
        </div>
        {meta ? <div className="ml-auto font-mono text-meta text-fg-muted">{meta}</div> : null}
      </header>
      <div className="px-card py-card">{children}</div>
    </section>
  );
}
