import type { ReactNode } from "react";

import { redirect } from "next/navigation";

import {
  ActionResult,
  actionResultPath,
  ActionResultNotice,
  accessNotice,
  BUTTON,
  FIELD,
  type ActionResultParams,
} from "../shared";
import { AvailabilityNotice } from "@/components/kit/availability-state";
import { Panel } from "@/components/kit/panel";
import { RecordTable, type RecordRow } from "@/components/kit/record-table";
import { ScreenHeader } from "@/components/kit/screen-header";
import { adminAccess, createTenant, listRegisteredTenants } from "@/server/admin";
import type { Tenant } from "@/server/identity";

type TenantsSearch = ActionResultParams;

const COLUMNS = [
  { key: "name", header: "Tenant" },
  { key: "partition", header: "Partition id" },
];

const HMAC_HELP =
  "The engine records the reference wme-hmac/<partition id> for where the tenant's HMAC key is kept. The reference is a name, not the key: provide the key under that name where the engine reads it.";

function tenantRow(tenant: Tenant): RecordRow {
  return {
    id: tenant.id,
    cells: {
      name: tenant.name,
      partition: <span className="font-mono text-meta text-fg-muted">{tenant.id}</span>,
    },
  };
}

export default async function TenantsPage({
  searchParams,
}: {
  searchParams?: Promise<TenantsSearch>;
}) {
  const params = (await searchParams) ?? {};
  const access = await adminAccess();
  if (access.kind !== "platform") {
    return (
      <>
        <ScreenHeader
          eyebrow="Administration"
          title="Tenants"
          purpose="Registered tenants with their name and partition id. Registering a tenant asks the engine to provision its partition first and the identity service to register it second."
        />
        <div className="mt-card max-w-prose">{accessNotice(access)}</div>
      </>
    );
  }

  const tenants = await listRegisteredTenants(access);
  let list: ReactNode;
  if (!tenants.ok) {
    list = (
      <AvailabilityNotice
        code={tenants.failure === "unreachable" ? "not-available" : "failed"}
        detail={
          tenants.failure === "unreachable"
            ? "The identity service did not answer the tenant list, so no tenant is listed."
            : "The identity service refused the tenant list for this account, so no tenant is listed."
        }
      />
    );
  } else {
    list = (
      <RecordTable
        caption="Registered tenants"
        columns={COLUMNS}
        rows={tenants.value.items.map(tenantRow)}
      />
    );
  }

  return (
    <>
      <ScreenHeader
        eyebrow="Administration"
        title="Tenants"
        purpose="Registered tenants with their name and partition id. Registering a tenant asks the engine to provision its partition first and the identity service to register it second."
      />
      <ActionResultNotice params={params} />
      <Panel title="Register a tenant" className="mt-card max-w-prose">
        <form method="post" action={createTenantAction} className="flex flex-col gap-control">
          {params.partition === undefined ? null : (
            <input type="hidden" name="partition" value={params.partition} />
          )}
          <label className="flex flex-col gap-tight text-meta text-fg-muted">
            <span>Tenant name</span>
            <input
              name="name"
              type="text"
              required
              defaultValue={params.name ?? ""}
              className={FIELD}
            />
          </label>
          <p className="max-w-prose text-meta text-fg-muted">{HMAC_HELP}</p>
          <button type="submit" className={BUTTON}>
            {params.partition === undefined ? "Register tenant" : "Repeat the registration for the same partition"}
          </button>
          <ActionResult params={params} form="create" />
        </form>
      </Panel>
      <Panel title="Registered tenants" meta={tenants.ok ? `${String(tenants.value.total)} total` : undefined} className="mt-card">
        {list}
      </Panel>
    </>
  );
}

async function createTenantAction(formData: FormData): Promise<void> {
  "use server";
  const name = String(formData.get("name") ?? "");
  const partition = formData.get("partition");
  const outcome = await createTenant(name, typeof partition === "string" ? partition : null);
  const retry: Record<string, string> = {};
  if (!outcome.ok && outcome.partition !== null) {
    retry.partition = outcome.partition;
    retry.name = name;
  }
  redirect(actionResultPath("/admin/tenants", "create", undefined, outcome, retry));
}
