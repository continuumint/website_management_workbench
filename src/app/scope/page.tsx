import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";

import {
  AvailabilityNotice,
  GatewayPendingScreen,
} from "@/components/kit/availability-state";
import { EmptyState } from "@/components/kit/empty-state";
import { Panel } from "@/components/kit/panel";
import { RecordTable, type RecordRow } from "@/components/kit/record-table";
import { ScreenHeader } from "@/components/kit/screen-header";

import { getSession, listTenants, selectTenant } from "@/server/session";
import type { Tenant } from "@/server/identity";

const COLUMNS = [
  { key: "tenant", header: "Tenant" },
  { key: "primary", header: "Primary" },
  { key: "open", header: "Open" },
];

const TENANT_LIST_FAILURES = {
  unreachable: "The identity service did not answer the tenant list, so no tenant is listed.",
  rejected: "The identity service refused the tenant list for this account, so no tenant is listed.",
} as const;

const OPEN_BUTTON = "rounded-full border bg-surface px-control font-mono text-meta leading-5 text-fg";

function tenantRow(tenant: Tenant): RecordRow {
  return {
    id: tenant.id,
    cells: {
      tenant: (
        <>
          <span className="block text-body text-fg">{tenant.name}</span>
          <span className="block font-mono text-meta text-fg-muted">{tenant.id}</span>
        </>
      ),
      primary: tenant.isPrimary ? "primary" : "no",
      open: (
        <form method="post" action={openTenantAction}>
          <input type="hidden" name="tenant" value={tenant.id} />
          <button type="submit" className={OPEN_BUTTON}>
            Open
          </button>
        </form>
      ),
    },
  };
}

export default async function ScopePage() {
  const session = await getSession();
  if (session.status === "pending") {
    return (
      <>
        <ScreenHeader
          eyebrow="Session"
          title="Scope"
          purpose="Choose the tenant to work in. Every request the console makes is made inside that tenant."
        />
        <GatewayPendingScreen screen="sign-in-scope" reason={session.reason} />
      </>
    );
  }
  if (session.status !== "signed-in") redirect("/sign-in");

  const tenants = await listTenants();
  let list: ReactNode;
  if (!tenants.ok) {
    list = (
      <AvailabilityNotice
        code={tenants.failure === "unreachable" ? "not-available" : "failed"}
        detail={TENANT_LIST_FAILURES[tenants.failure]}
      />
    );
  } else if (tenants.value.items.length === 0) {
    list = (
      <>
        <EmptyState
          title="No tenant to open"
          explanation="This account has no tenant, so no console screen can be opened. A platform administrator assigns tenants to accounts."
        />
        <p className="mt-control text-body">
          <Link href="/admin/tenants" className="text-accent underline decoration-dotted hover:bg-accent-soft">
            Register a tenant
          </Link>{" "}
          (platform administrators only)
        </p>
      </>
    );
  } else {
    list = (
      <RecordTable
        caption="Tenants of this account"
        columns={COLUMNS}
        rows={tenants.value.items.map(tenantRow)}
      />
    );
  }

  return (
    <>
      <ScreenHeader
        eyebrow="Session"
        title="Scope"
        purpose={`Signed in as ${session.username}. Choose the tenant to work in. Every request the console makes is made inside that tenant.`}
      />
      <Panel title="Tenant choice" className="mt-card max-w-prose">
        {list}
      </Panel>
    </>
  );
}

async function openTenantAction(formData: FormData): Promise<void> {
  "use server";
  const chosen = await selectTenant(String(formData.get("tenant") ?? ""));
  // A tenant the account no longer holds is not written; the tenant choice
  // then lists what the account holds now.
  redirect(chosen ? "/overview" : "/scope");
}
