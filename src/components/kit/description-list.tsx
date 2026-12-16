import type { ReactNode } from "react";

/**
 * L3 kit — description list: field and value rows. A missing value renders
 * "not recorded".
 */

export type DescriptionItem = { term: string; detail: ReactNode | null | undefined };

const NOT_RECORDED = "not recorded";

export function DescriptionList({ items }: { items: ReadonlyArray<DescriptionItem> }) {
  return (
    <dl className="flex flex-col">
      {items.map((item) => (
        <div
          key={item.term}
          className="flex flex-col gap-tight border-b border-border py-control last:border-b-0 sm:flex-row sm:gap-control"
        >
          <dt className="font-mono text-meta uppercase text-fg-muted sm:w-rail sm:shrink-0">
            {item.term}
          </dt>
          <dd className="min-w-0 text-body text-fg">
            {item.detail === null || item.detail === undefined || item.detail === "" ? (
              <span className="text-meta text-fg-muted">{NOT_RECORDED}</span>
            ) : (
              item.detail
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
