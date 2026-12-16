import type { ReactNode } from "react";

/**
 * L3 kit — record table: a semantic table with a caption, scope="col"
 * headers and a focusable, labelled overflow region for narrow widths. A
 * missing cell value renders "not recorded"; so does a table with no rows.
 */

export type RecordValue = ReactNode | null | undefined;
export type RecordColumn = { key: string; header: string };
export type RecordRow = { id: string; cells: Readonly<Record<string, RecordValue>> };

const NOT_RECORDED = "not recorded";

function Cell({ value }: { value: RecordValue }) {
  if (value === null || value === undefined || value === "") {
    return <span className="text-meta text-fg-muted">{NOT_RECORDED}</span>;
  }
  return <>{value}</>;
}

export function RecordTable({
  caption,
  columns,
  rows,
}: {
  /** Accessible name of the table and its overflow region. */
  caption: string;
  columns: ReadonlyArray<RecordColumn>;
  rows: ReadonlyArray<RecordRow>;
}) {
  return (
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className="overflow-x-auto rounded-card border border-border bg-surface-raised"
    >
      <table className="w-full border-collapse text-body">
        <caption className="px-card py-control text-left font-mono text-meta text-fg-muted">
          {caption}
        </caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className="border-b border-border bg-surface px-card py-control text-left font-mono text-meta text-fg"
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-card py-control text-meta text-fg-muted">
                {NOT_RECORDED}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row.id} className="border-b border-border last:border-b-0">
                {columns.map((column) => (
                  <td key={column.key} className="px-card py-control align-top text-fg">
                    <Cell value={row.cells[column.key]} />
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
