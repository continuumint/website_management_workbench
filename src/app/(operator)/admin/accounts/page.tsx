import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import {
  ActionResult,
  actionResultPath,
  ActionResultNotice,
  accessNotice,
  BUTTON,
  FIELD,
  FORM_STACK,
  ROW_BUTTON,
  type ActionResultParams,
} from "../shared";
import { AvailabilityNotice } from "@/components/kit/availability-state";
import { Panel } from "@/components/kit/panel";
import { RecordTable, type RecordRow } from "@/components/kit/record-table";
import { ScreenHeader } from "@/components/kit/screen-header";
import { StatePill } from "@/components/kit/state-pill";
import {
  adminAccess,
  createAccount,
  deleteAccount,
  listAccounts,
  resetAccountPassword,
  setAccountState,
} from "@/server/admin";
import type { AdminAccount } from "@/server/identity";

type AccountsSearch = ActionResultParams;
type StateAction = "enable" | "disable" | "unlock";

const COLUMNS = [
  { key: "account", header: "Account" },
  { key: "email", header: "Email" },
  { key: "status", header: "Status" },
  { key: "actions", header: "Actions" },
];

const STATE_ACTIONS: ReadonlyArray<[StateAction, string]> = [
  ["enable", "Enable"],
  ["disable", "Disable"],
  ["unlock", "Unlock"],
];

const STATE_TONE: Record<string, "success" | "warn" | "danger" | "muted"> = {
  ACTIVE: "success",
  LOCKED: "warn",
  DISABLED: "danger",
};

function stateAction(value: FormDataEntryValue | null): StateAction | null {
  return value === "enable" || value === "disable" || value === "unlock" ? value : null;
}

function accountCell(account: AdminAccount): ReactNode {
  return (
    <>
      <span className="block text-body text-fg">{account.username}</span>
      <span className="block text-meta text-fg-muted">{account.displayName ?? "no display name"}</span>
      <span className="block font-mono text-meta text-fg-muted">{account.id}</span>
    </>
  );
}

function actionsCell(account: AdminAccount, params: AccountsSearch): ReactNode {
  return (
    <div className="flex flex-col gap-control">
      <form method="post" action={accountStateAction} className={FORM_STACK}>
        {STATE_ACTIONS.map(([action, label]) => (
          <button key={action} type="submit" name="action" value={action} className={ROW_BUTTON}>
            {label}
          </button>
        ))}
        <input type="hidden" name="id" value={account.id} />
      </form>
      <ActionResult params={params} form="state" target={account.id} />
      <form method="post" action={resetPasswordAction} className={FORM_STACK}>
        <label className="flex flex-col gap-tight text-meta text-fg-muted">
          <span>New password</span>
          <input
            name="newPassword"
            type="password"
            autoComplete="new-password"
            required
            className={FIELD}
          />
        </label>
        <button type="submit" className={ROW_BUTTON}>
          Reset password
        </button>
        <input type="hidden" name="id" value={account.id} />
      </form>
      <ActionResult params={params} form="reset" target={account.id} />
      <form method="post" action={deleteAccountAction} className={FORM_STACK}>
        <label className="flex items-center gap-tight text-meta text-fg-muted">
          <input name="confirm" type="checkbox" required />
          <span>Confirm deletion of this account</span>
        </label>
        <button type="submit" className={ROW_BUTTON}>
          Delete
        </button>
        <input type="hidden" name="id" value={account.id} />
      </form>
      <ActionResult params={params} form="delete" target={account.id} />
    </div>
  );
}

function accountRow(account: AdminAccount, params: AccountsSearch): RecordRow {
  const status = account.status ?? "";
  return {
    id: account.id,
    cells: {
      account: accountCell(account),
      email: account.email,
      status: <StatePill label={status} tone={STATE_TONE[status] ?? "muted"} />,
      actions: actionsCell(account, params),
    },
  };
}

export default async function AccountsPage({
  searchParams,
}: {
  searchParams?: Promise<AccountsSearch>;
}) {
  const params = (await searchParams) ?? {};
  const access = await adminAccess();
  if (access.kind !== "platform" && access.kind !== "tenant") {
    return (
      <>
        <ScreenHeader
          eyebrow="Administration"
          title="Accounts"
          purpose="Accounts this administrator may see, with the actions that enable, disable, unlock, reset the password of and delete one."
        />
        <div className="mt-card max-w-prose">{accessNotice(access)}</div>
      </>
    );
  }

  const accounts = await listAccounts(access);
  let list: ReactNode;
  if (!accounts.ok) {
    list = (
      <AvailabilityNotice
        code={accounts.failure === "unreachable" ? "not-available" : "failed"}
        detail={
          accounts.failure === "unreachable"
            ? "The identity service did not answer the account list, so no account is listed."
            : "The identity service refused the account list for this account, so no account is listed."
        }
      />
    );
  } else {
    list = (
      <RecordTable
        caption={access.kind === "tenant" ? `Members of tenant ${access.tenant}` : "Accounts"}
        columns={COLUMNS}
        rows={accounts.value.items.map((account) => accountRow(account, params))}
      />
    );
  }

  return (
    <>
      <ScreenHeader
        eyebrow="Administration"
        title="Accounts"
        purpose={
          access.kind === "tenant"
            ? `Members of tenant ${access.tenant}, with the actions that enable, disable, unlock, reset the password of and delete one. A new account joins this tenant.`
            : "Every account, with the actions that enable, disable, unlock, reset the password of and delete one. A new account may join a tenant."
        }
      />
      <ActionResultNotice params={params} />
      <Panel title="Create an account" className="mt-card max-w-prose">
        <form method="post" action={createAccountAction} className="flex flex-col gap-control">
          <label className="flex flex-col gap-tight text-meta text-fg-muted">
            <span>Username</span>
            <input name="username" type="text" required className={FIELD} />
          </label>
          <label className="flex flex-col gap-tight text-meta text-fg-muted">
            <span>Display name</span>
            <input name="displayName" type="text" required className={FIELD} />
          </label>
          <label className="flex flex-col gap-tight text-meta text-fg-muted">
            <span>Email</span>
            <input name="email" type="email" required className={FIELD} />
          </label>
          <label className="flex flex-col gap-tight text-meta text-fg-muted">
            <span>Initial password</span>
            <input name="password" type="password" autoComplete="new-password" required className={FIELD} />
          </label>
          {access.kind === "platform" ? (
            <label className="flex flex-col gap-tight text-meta text-fg-muted">
              <span>Tenant id (optional; empty leaves the account in no tenant)</span>
              <input name="tenantId" type="text" className={FIELD} />
            </label>
          ) : (
            <p className="text-meta text-fg-muted">The account joins tenant {access.tenant}.</p>
          )}
          <button type="submit" className={BUTTON}>
            Create account
          </button>
          <ActionResult params={params} form="create" />
        </form>
      </Panel>
      <Panel
        title={access.kind === "tenant" ? "Members of the tenant" : "Accounts"}
        meta={accounts.ok ? `${String(accounts.value.total)} total` : undefined}
        className="mt-card"
      >
        {list}
      </Panel>
    </>
  );
}

async function createAccountAction(formData: FormData): Promise<void> {
  "use server";
  const tenantId = formData.get("tenantId");
  const outcome = await createAccount({
    username: String(formData.get("username") ?? ""),
    displayName: String(formData.get("displayName") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    tenantId: typeof tenantId === "string" ? tenantId : null,
  });
  redirect(actionResultPath("/admin/accounts", "create", undefined, outcome));
}

async function accountStateAction(formData: FormData): Promise<void> {
  "use server";
  const action = stateAction(formData.get("action"));
  const id = String(formData.get("id") ?? "");
  const outcome =
    action === null
      ? { ok: false as const, code: "failed" as const, message: "Unknown account action; nothing was changed." }
      : await setAccountState(action, id);
  redirect(actionResultPath("/admin/accounts", "state", id, outcome));
}

async function resetPasswordAction(formData: FormData): Promise<void> {
  "use server";
  const id = String(formData.get("id") ?? "");
  const outcome = await resetAccountPassword(id, String(formData.get("newPassword") ?? ""));
  redirect(actionResultPath("/admin/accounts", "reset", id, outcome));
}

async function deleteAccountAction(formData: FormData): Promise<void> {
  "use server";
  const id = String(formData.get("id") ?? "");
  const outcome = await deleteAccount(id, formData.get("confirm") === "on");
  redirect(actionResultPath("/admin/accounts", "delete", id, outcome));
}
