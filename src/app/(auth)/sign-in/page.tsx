import { redirect } from "next/navigation";

import { AvailabilityNotice } from "@/components/kit/availability-state";
import { Panel } from "@/components/kit/panel";
import { ScreenHeader } from "@/components/kit/screen-header";

import {
  getSessionDetailed,
  signIn,
  type SignInResult,
} from "@/server/session";

/**
 * L5 — sign-in and scope shell. Minimal phase-1 wiring:
 *  - The page renders a credentials form. Submitting it calls the gateway
 *    `login` GraphQL mutation server-side, writes the resulting session
 *    cookie, and redirects to the operator overview.
 *  - If the session cookie is already valid, we skip the form and send the
 *    user straight to the overview.
 *  - Sign-out lives at /sign-out as a route handler.
 */
export default async function SignInPage({
  searchParams,
}: {
  searchParams?: Promise<{ error?: string }>;
}) {
  const session = await getSessionDetailed();
  if (session.status === "authorized") {
    redirect("/overview");
  }

  const sp = (await searchParams) ?? {};
  const errorReason = sp.error;

  return (
    <>
      <ScreenHeader
        eyebrow="Session"
        title="Sign in"
        purpose="Phase 1 end-to-end proof: sign in against the live gateway."
      />
      <Panel
        title="Operator credentials"
        meta={session.status}
        className="mt-card max-w-prose"
      >
        {errorReason ? (
          <div className="mb-control">
            <AvailabilityNotice code="failed" detail={errorReason} />
          </div>
        ) : null}
        <form
          method="post"
          action={signInAction}
          className="flex flex-col gap-control"
          data-testid="sign-in-form"
        >
          <label className="flex flex-col gap-tight text-meta text-fg-muted">
            <span>Email</span>
            <input
              name="email"
              type="email"
              required
              defaultValue="e2e-admin@example.test"
              className="rounded-card border border-border bg-surface px-control py-tight text-body text-fg"
            />
          </label>
          <label className="flex flex-col gap-tight text-meta text-fg-muted">
            <span>Password</span>
            <input
              name="password"
              type="password"
              required
              defaultValue="EndToEnd-Test-Pass-2026!"
              className="rounded-card border border-border bg-surface px-control py-tight text-body text-fg"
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
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const result: SignInResult = await signIn(email, password);
  if (result.ok) {
    redirect("/overview");
  }
  const reason = encodeURIComponent(result.reason);
  redirect(`/sign-in?error=${reason}`);
}
