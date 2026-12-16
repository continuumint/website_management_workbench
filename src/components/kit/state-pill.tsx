/**
 * L3 kit — state pill: a state label with a tone. The label is always text;
 * the tone (border and text colour) is only a secondary cue. A missing label
 * reads "not recorded", never an empty pill.
 */

export type PillTone = "muted" | "warn" | "danger" | "success";

const TONE_CLASSES: Record<PillTone, string> = {
  muted: "border-border text-fg-muted",
  warn: "border-warn text-warn",
  danger: "border-danger text-danger",
  success: "border-success text-success",
};

export function StatePill({
  label,
  tone,
  className = "",
}: {
  /** The state text; blank renders "not recorded". */
  label: string;
  tone: PillTone;
  className?: string;
}) {
  const text = label.trim().length > 0 ? label : "not recorded";
  return (
    <span
      className={`inline-flex w-fit items-center whitespace-nowrap rounded-full border bg-surface px-control py-tight font-mono text-meta leading-5 ${TONE_CLASSES[tone]} ${className}`}
    >
      {text}
    </span>
  );
}
