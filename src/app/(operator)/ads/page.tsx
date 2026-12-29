import { Panel } from "@/components/kit/panel";
import { ScreenHeader } from "@/components/kit/screen-header";
import { AvailabilityNotice } from "@/components/kit/availability-state";
import { RecordTable } from "@/components/kit/record-table";
import { EmptyState } from "@/components/kit/empty-state";
import { readAdvertisingDraftView } from "@/server/advertising-draft";

export default async function AdsPage({
  searchParams,
}: {
  searchParams: Promise<{ revision?: string }>;
}) {
  const params = await searchParams;
  const revision = params.revision ?? "rev-current";
  const view = await readAdvertisingDraftView(revision);
  return (
    <>
      <ScreenHeader
        eyebrow="Advertising"
        title="Ad decisions"
        purpose="Exact draft revision, account, currency, period, maximum spend and proposed operation for human review. Submit an explicit decision to the server, not a client-asserted actor."
      />
      <Panel title="Draft" className="mt-card">
        {view.status === "denied" ? (
          <AvailabilityNotice code="permission-denied" detail="The advertising decision screen is not enabled for this session." />
        ) : null}
        {view.status === "unavailable" ? (
          <AvailabilityNotice code="not-available" detail="The advertising decision service is unavailable." />
        ) : null}
        {view.status === "stale" ? (
          <AvailabilityNotice code="stale-read" detail={`Revision ${view.revision} is no longer current.`} />
        ) : null}
        {view.status === "ready" ? (
          <>
            <p>Revision {view.draft.revision}</p>
            <RecordTable
              rows={[
                { id: "tenant", cells: { tenant: view.draft.tenant } },
                { id: "account", cells: { account: view.draft.account } },
                { id: "operation", cells: { operation: view.draft.operation } },
                { id: "currency", cells: { currency: view.draft.currency } },
                { id: "maximum-spend", cells: { spend: view.draft.maximumSpend } },
                { id: "period-start", cells: { start: view.draft.period.start } },
                { id: "period-end", cells: { end: view.draft.period.end } },
              ]}
              columns={[
                { key: "tenant", label: "Tenant" },
                { key: "account", label: "Account" },
                { key: "operation", label: "Operation" },
                { key: "currency", label: "Currency" },
                { key: "spend", label: "Maximum spend" },
                { key: "start", label: "Period start" },
                { key: "end", label: "Period end" },
              ]}
            />
            <RecordTable
              rows={view.draft.fields.map((field, index) => ({
                id: `field-${index}`,
                cells: { key: field.key, value: field.value },
              }))}
              columns={[
                { key: "key", label: "Field" },
                { key: "value", label: "Value" },
              ]}
            />
            <form method="post" action="/api/ads/decide">
              <input type="hidden" name="revision" value={view.draft.revision} />
              <input type="hidden" name="account" value={view.draft.account} />
              <button type="submit" name="decision" value="approve">Approve</button>
              <button type="submit" name="decision" value="reject">Reject</button>
            </form>
          </>
        ) : null}
        {view.status === "ready" && view.draft.fields.length === 0 ? (
          <EmptyState title="No draft" explanation="No fields recorded for this revision." />
        ) : null}
      </Panel>
    </>
  );
}
