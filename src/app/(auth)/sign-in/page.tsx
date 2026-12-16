import { AvailabilityNotice } from "@/components/kit/availability-state";
import { Panel } from "@/components/kit/panel";
import { ScreenHeader } from "@/components/kit/screen-header";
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
      <ScreenHeader
        eyebrow="Session"
        title="Sign in"
        purpose="Operator sign-in and tenant/scope selection are part of the W-00 shell. A session can only be designed after the gateway confirms its auth operations, so sign-in is not implemented yet and no session state exists."
      />
      <Panel title="Session status" meta={session.status} className="mt-card max-w-prose">
        <AvailabilityNotice code="blocked" detail={session.reason} />
      </Panel>
    </>
  );
}
