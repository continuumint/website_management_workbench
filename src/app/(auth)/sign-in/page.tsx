import { redirect } from "next/navigation";

import { AvailabilityNotice, GatewayPendingScreen } from "@/components/kit/availability-state";
import { Panel } from "@/components/kit/panel";
import { ScreenHeader } from "@/components/kit/screen-header";

import { resumablePath } from "@/lib/return-to";
import { getSession, landingPath, SIGN_IN_MESSAGES, signIn } from "@/server/session";

type SignInSearch = { returnTo?: string; error?: string };

const FIELD =
  "rounded-card border border-border bg-surface px-control py-tight text-body text-fg";

export default async function SignInPage({
  searchParams,
}: {
  searchParams?: Promise<SignInSearch>;
}) {
  const session = await getSession();
  const params = (await searchParams) ?? {};
  if (session.status === "signed-in") redirect(landingPath(session.tenant, params.returnTo));

  if (session.status === "pending") {
    return (
      <>
        <ScreenHeader
          eyebrow="Session"
          title="Sign in"
          purpose="Sign in with the email and password of an administrator account."
        />
        <GatewayPendingScreen screen="sign-in-scope" reason={session.reason} />
      </>
    );
  }

  const returnTo = resumablePath(params.returnTo);
  return (
    <>
      <ScreenHeader
        eyebrow="Session"
        title="Sign in"
        purpose="Sign in with the email and password of an administrator account. An account with a one-time code is asked for it in a second step."
      />
      <Panel title="Administrator account" className="mt-card max-w-prose">
        {params.error !== undefined ? (
          <div className="mb-control">
            <AvailabilityNotice
              code={params.error === "unreachable" ? "not-available" : "permission-denied"}
              detail={SIGN_IN_MESSAGES[params.error === "unreachable" ? "unreachable" : "rejected"]}
            />
          </div>
        ) : null}
        <form
          method="post"
          action={signInAction}
          className="flex flex-col gap-control"
          data-testid="sign-in-form"
        >
          {returnTo === null ? null : (
            <input type="hidden" name="returnTo" value={returnTo} />
          )}
          <label className="flex flex-col gap-tight text-meta text-fg-muted">
            <span>Email</span>
            <input name="email" type="email" autoComplete="username" required className={FIELD} />
          </label>
          <label className="flex flex-col gap-tight text-meta text-fg-muted">
            <span>Password</span>
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className={FIELD}
            />
          </label>
          <button
            type="submit"
            className="self-start rounded-full border bg-surface px-control font-mono text-meta leading-5 text-fg"
          >
            Sign in
          </button>
        </form>
      </Panel>
    </>
  );
}

async function signInAction(formData: FormData): Promise<void> {
  "use server";
  const returnTo = resumablePath(formData.get("returnTo"));
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const outcome = await signIn(email, password);
  if (!outcome.ok) {
    const query = new URLSearchParams({ error: outcome.failure });
    if (returnTo !== null) query.set("returnTo", returnTo);
    redirect(`/sign-in?${query.toString()}`);
  }
  redirect(outcome.mfa ? "/sign-in/mfa" : landingPath(outcome.tenant, returnTo));
}
