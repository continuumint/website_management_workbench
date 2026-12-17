import type { ReactNode } from "react";

import { AvailabilityNotice } from "@/components/kit/availability-state";
import { ADMIN_DENIED_REASON, type AdminAccess, type AdminOutcome } from "@/server/admin";

export const FIELD =
  "rounded-card border border-border bg-surface px-control py-tight text-body text-fg";
export const BUTTON =
  "self-start rounded-full border border-border bg-surface px-control font-mono text-meta leading-5 text-fg hover:bg-accent-soft";
export const ROW_BUTTON =
  "self-start rounded-full border border-border bg-surface px-control py-tight font-mono text-meta leading-5 text-fg hover:bg-accent-soft";
export const FORM_STACK = "flex flex-wrap items-center gap-tight";

/** The query an administration page carries after one of its forms was submitted. */
export type ActionResultParams = {
  result?: string;
  message?: string;
  form?: string;
  target?: string;
  partition?: string;
  name?: string;
};

export type ActionResultView =
  | { kind: "ok" | "failed"; message: string }
  | { kind: "notice"; code: "permission-denied" | "not-available"; message: string };

export function actionResult(params: ActionResultParams): ActionResultView | null {
  const message = params.message ?? "";
  switch (params.result) {
    case "ok":
    case "failed":
      return { kind: params.result, message };
    case "permission-denied":
    case "not-available":
      return { kind: "notice", code: params.result, message };
    default:
      return null;
  }
}

/** Where an action sends the browser after it ran: the same page, with the outcome in the query. */
export function actionResultPath(
  page: string,
  form: string,
  target: string | undefined,
  outcome: AdminOutcome,
  extra: Record<string, string> = {},
): string {
  const query = new URLSearchParams({
    result: outcome.ok ? "ok" : outcome.code,
    message: outcome.message,
    form,
    ...extra,
  });
  if (target !== undefined) query.set("target", target);
  return `${page}?${query.toString()}`;
}

/** The outcome of one submitted form, rendered beside that form only. */
export function ActionResult({
  params,
  form,
  target,
}: {
  params: ActionResultParams;
  form: string;
  target?: string;
}): ReactNode {
  const result = actionResult(params);
  if (result === null || result.kind === "notice" || params.form !== form) return null;
  if ((params.target ?? undefined) !== target) return null;
  if (result.kind === "ok") {
    return <p role="status" className="text-body text-success">{result.message}</p>;
  }
  return <p role="alert" className="text-body text-danger">{result.message}</p>;
}

/** The outcome an action reported without reaching a form: the right was refused, or the identity service was silent. */
export function ActionResultNotice({ params }: { params: ActionResultParams }): ReactNode {
  const result = actionResult(params);
  if (result === null || result.kind !== "notice") return null;
  return (
    <div className="mt-card max-w-prose">
      <AvailabilityNotice code={result.code} detail={result.message} />
    </div>
  );
}

/** The notice a caller without the screen's right, or without an answer, sees instead of the screen. */
export function accessNotice(access: AdminAccess): ReactNode {
  if (access.kind === "unavailable" && access.failure === "unreachable") {
    return (
      <AvailabilityNotice
        code="not-available"
        detail="The identity service did not answer when this account was read, so its right for this screen is unknown and nothing on the screen is available."
      />
    );
  }
  return <AvailabilityNotice code="permission-denied" detail={ADMIN_DENIED_REASON} />;
}
