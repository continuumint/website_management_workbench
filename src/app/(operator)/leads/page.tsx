import { GatewayPendingScreen } from "@/components/kit/availability-state";
import { Panel } from "@/components/kit/panel";
import { ScreenHeader } from "@/components/kit/screen-header";
import { StatePill } from "@/components/kit/state-pill";
import { getSession, screenHoldReason } from "@/server/session";
import { AVAILABILITY_LABELS } from "@/types/availability";

/**
 * L5 — lead inbox screen (plan §5.2). Its reads go through leadHandoffList
 * with site/source, submission time and receipt state; contact details stay
 * gated behind the Marketing PII permission, which the confirmed capability
 * mapping does not define yet, so no contact control is offered at any
 * state of this screen. Nothing renders until the engine reads are connected; the
 * contact-details panel states the PII gate, which holds in every state.
 */
export default async function LeadsPage() {
  const session = await getSession();
  return (
    <>
      <ScreenHeader
        eyebrow="Lead pilot"
        title="Leads"
        purpose="The authorized inbox lists site, source, submission time and local receipt state from the Marketing Engine, per lead."
      />
      <GatewayPendingScreen screen="leads" reason={screenHoldReason(session)} />
      <Panel
        title="Contact details"
        meta={<StatePill label={AVAILABILITY_LABELS["permission-denied"]} tone="danger" />}
        className="mt-card max-w-prose"
      >
        <p className="text-body text-fg">
          Contact details require the Marketing PII permission; that permission does not exist in
          the confirmed capability mapping yet, so contact details are unavailable and no contact
          control is offered.
        </p>
      </Panel>
    </>
  );
}
