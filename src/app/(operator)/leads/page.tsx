import { GatewayPendingScreen } from "@/components/kit/availability-state";
import { getSession } from "@/server/session";

/**
 * L5 — lead inbox screen (plan §5.2). Its reads go through leadHandoffList
 * with site/source, submission time and receipt state; contact details stay
 * gated behind the Marketing PII permission, which the confirmed capability
 * mapping does not define yet, so no contact control is offered at any
 * state of this screen. Nothing renders until the session resolves.
 */
export default function LeadsPage() {
  const session = getSession();
  return (
    <>
      <h1 className="text-display text-fg">Leads</h1>
      <p className="mt-control max-w-prose text-body text-fg">
        The authorized inbox lists site, source, submission time and local receipt state from the
        Marketing Engine, per lead. Contact details require the Marketing PII permission; that
        permission does not exist in the confirmed capability mapping yet, so contact details are
        unavailable and no contact control is offered.
      </p>
      <GatewayPendingScreen screen="leads" reason={session.reason} />
    </>
  );
}
