import { AvailabilityState } from "@/components/kit/availability-state";
import { getSession } from "@/server/session";

/**
 * L5 — sign-in and scope shell. This page is the shell, not a working flow:
 * no session mechanism exists until the Phase 0 gateway confirmations land
 * (kickoff §4.5), so there is deliberately no credentials form and no
 * authenticated state to fake. The rendered panel states the blocker.
 */
export default function SignInPage() {
  const session = getSession();
  return (
    <>
      <h1 className="text-display text-fg">Sign in</h1>
      <p className="mt-control max-w-prose text-body text-fg">
        Operator sign-in and tenant/scope selection are part of the W-00 shell. A session can only
        be designed after the gateway confirms its auth operations, so sign-in is not implemented
        yet and no session state exists.
      </p>
      <div className="mt-card max-w-prose">
        <AvailabilityState code="blocked" detail={session.reason} />
      </div>
    </>
  );
}
