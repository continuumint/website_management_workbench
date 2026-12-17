import { redirect } from "next/navigation";

import { AvailabilityNotice, GatewayPendingScreen } from "@/components/kit/availability-state";
import { Panel } from "@/components/kit/panel";
import { ScreenHeader } from "@/components/kit/screen-header";

import { resumablePath } from "@/lib/return-to";
import {
  completeMfa,
  getSession,
  landingPath,
  MFA_MESSAGES,
  readMfaFactors,
} from "@/server/session";

type MfaSearch = { returnTo?: string; error?: string };

const CODE_FIELD =
  "rounded-card border border-border bg-surface px-control py-tight font-mono text-body text-fg";

export default async function SignInMfaPage({
  searchParams,
}: {
  searchParams?: Promise<MfaSearch>;
}) {
  const session = await getSession();
  const params = (await searchParams) ?? {};
  if (session.status === "signed-in") redirect(landingPath(session.tenant, params.returnTo));

  if (session.status === "pending") {
    return (
      <>
        <ScreenHeader eyebrow="Session" title="One-time code" purpose="The second sign-in step." />
        <GatewayPendingScreen screen="sign-in-scope" reason={session.reason} />
      </>
    );
  }

  // The one-time sign-in token lives five minutes in its own cookie; without
  // it there is no first step to complete.
  const factors = await readMfaFactors();
  if (factors === null) redirect("/sign-in");

  const returnTo = resumablePath(params.returnTo);
  return (
    <>
      <ScreenHeader
        eyebrow="Session"
        title="One-time code"
        purpose="Enter the current code from the one-time code method registered on your account."
      />
      <Panel
        title="Second step"
        meta={
          <ul className="flex flex-col gap-tight">
            {factors.map((factor) => (
              <li key={factor.id}>
                {factor.type} ({factor.enabled ? "enabled" : "disabled"})
              </li>
            ))}
          </ul>
        }
        className="mt-card max-w-prose"
      >
        {params.error !== undefined ? (
          <div className="mb-control">
            <AvailabilityNotice
              code={params.error === "unreachable" ? "not-available" : "permission-denied"}
              detail={MFA_MESSAGES[params.error === "unreachable" ? "unreachable" : "rejected"]}
            />
          </div>
        ) : null}
        <form
          method="post"
          action={mfaAction}
          className="flex flex-col gap-control"
          data-testid="mfa-form"
        >
          {returnTo === null ? null : (
            <input type="hidden" name="returnTo" value={returnTo} />
          )}
          <label className="flex flex-col gap-tight text-meta text-fg-muted">
            <span>Code</span>
            <input
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              className={CODE_FIELD}
            />
          </label>
          <button
            type="submit"
            className="self-start rounded-full border bg-surface px-control font-mono text-meta leading-5 text-fg"
          >
            Continue
          </button>
        </form>
      </Panel>
    </>
  );
}

async function mfaAction(formData: FormData): Promise<void> {
  "use server";
  const returnTo = resumablePath(formData.get("returnTo"));
  const code = String(formData.get("code") ?? "").trim();
  const outcome = await completeMfa(code);
  if (!outcome.ok) {
    const query = new URLSearchParams({ error: outcome.failure });
    if (returnTo !== null) query.set("returnTo", returnTo);
    redirect(`/sign-in/mfa?${query.toString()}`);
  }
  redirect(landingPath(outcome.tenant, returnTo));
}
