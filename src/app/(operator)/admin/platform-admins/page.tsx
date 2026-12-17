import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import {
  ActionResult,
  actionResultPath,
  ActionResultNotice,
  accessNotice,
  BUTTON,
  FIELD,
  ROW_BUTTON,
  type ActionResultParams,
} from "../shared";
import { AvailabilityNotice } from "@/components/kit/availability-state";
import { Panel } from "@/components/kit/panel";
import { RecordTable, type RecordRow } from "@/components/kit/record-table";
import { ScreenHeader } from "@/components/kit/screen-header";
import { StatePill } from "@/components/kit/state-pill";
import { adminAccess, assignPlatformRole, listPlatformAdmins, revokePlatformRole } from "@/server/admin";
import type { AdminAccount } from "@/server/identity";

type PlatformAdminsSearch = ActionResultParams;

const COLUMNS = [
  { key: "account", header: "Account" },
  { key: "email", header: "Email" },
  { key: "status", header: "Status" },
  { key: "actions", header: "Actions" },
];

function holderRow(account: AdminAccount, callerId: string, params: PlatformAdminsSearch): RecordRow {
  const status = account.status ?? "";
  return {
    id: account.id,
    cells: {
      account: (
        <>
          <span className="block text-body text-fg">{account.username}</span>
          <span className="block text-meta text-fg-muted">{account.displayName ?? "no display name"}</span>
          <span className="block font-mono text-meta text-fg-muted">{account.id}</span>
        </>
      ),
      email: account.email,
      status: <StatePill label={status} tone={status === "ACTIVE" ? "success" : "warn"} />,
      actions:
        account.id === callerId ? (
          <>
            <p className="text-meta text-fg-muted">Your own account: the platform role stays.</p>
            <ActionResult params={params} form="revoke" target={account.id} />
          </>
        ) : (
          <form method="post" action={revokeAction} className="flex flex-col gap-control">
            <button type="submit" className={ROW_BUTTON}>
              Revoke platform role
            </button>
            <input type="hidden" name="userId" value={account.id} />
            <ActionResult params={params} form="revoke" target={account.id} />
          </form>
        ),
    },
  };
}

export default async function PlatformAdminsPage({
  searchParams,
}: {
  searchParams?: Promise<PlatformAdminsSearch>;
}) {
  const params = (await searchParams) ?? {};
  const access = await adminAccess();
  if (access.kind !== "platform") {
    return (
      <>
        <ScreenHeader
          eyebrow="Administration"
          title="Platform administrators"
          purpose="Accounts that hold the platform role, with the action to give an account the role and to revoke it from another administrator."
        />
        <div className="mt-card max-w-prose">{accessNotice(access)}</div>
      </>
    );
  }

  const holders = await listPlatformAdmins(access);
  let list: ReactNode;
  if (!holders.ok) {
    list = (
      <AvailabilityNotice
        code={holders.failure === "unreachable" ? "not-available" : "failed"}
        detail={holders.message}
      />
    );
  } else {
    list = (
      <RecordTable
        caption="Accounts with the platform role"
        columns={COLUMNS}
        rows={holders.value.items.map((account) => holderRow(account, access.account.id, params))}
      />
    );
  }

  return (
    <>
      <ScreenHeader
        eyebrow="Administration"
        title="Platform administrators"
        purpose="Accounts that hold the platform role, with the action to give an account the role and to revoke it from another administrator."
      />
      <ActionResultNotice params={params} />
      <Panel title="Give the platform role" className="mt-card max-w-prose">
        <form method="post" action={assignAction} className="flex flex-col gap-control">
          <label className="flex flex-col gap-tight text-meta text-fg-muted">
            <span>Account id</span>
            <input name="userId" type="text" required className={FIELD} />
          </label>
          <button type="submit" className={BUTTON}>
            Give platform role
          </button>
          <ActionResult params={params} form="assign" />
        </form>
      </Panel>
      <Panel
        title="Accounts with the platform role"
        meta={holders.ok ? `${String(holders.value.items.length)} listed` : undefined}
        className="mt-card"
      >
        {list}
      </Panel>
    </>
  );
}

async function assignAction(formData: FormData): Promise<void> {
  "use server";
  const outcome = await assignPlatformRole(String(formData.get("userId") ?? ""));
  redirect(actionResultPath("/admin/platform-admins", "assign", undefined, outcome));
}

async function revokeAction(formData: FormData): Promise<void> {
  "use server";
  const userId = String(formData.get("userId") ?? "");
  const outcome = await revokePlatformRole(userId);
  redirect(actionResultPath("/admin/platform-admins", "revoke", userId, outcome));
}
