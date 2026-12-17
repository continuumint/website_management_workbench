import type { ReactNode } from "react";
import Link from "next/link";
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
import { EmptyState } from "@/components/kit/empty-state";
import { Panel } from "@/components/kit/panel";
import { RecordTable, type RecordRow } from "@/components/kit/record-table";
import { ScreenHeader } from "@/components/kit/screen-header";
import { StatePill } from "@/components/kit/state-pill";
import {
  addExistingMember,
  addMember,
  adminAccess,
  listMembers,
  removeMember,
  setMemberStatus,
} from "@/server/admin";
import type { Member } from "@/server/identity";

type MembersSearch = ActionResultParams;

const COLUMNS = [
  { key: "account", header: "Account" },
  { key: "email", header: "Email" },
  { key: "status", header: "Membership" },
  { key: "joined", header: "Joined" },
  { key: "actions", header: "Actions" },
];

const CHANGE_TENANT_LINK = "text-accent underline decoration-dotted hover:bg-accent-soft";

function memberRow(member: Member, params: MembersSearch): RecordRow {
  const status = member.status ?? "";
  const userId = member.userId;
  return {
    id: member.id,
    cells: {
      account: (
        <>
          <span className="block text-body text-fg">{member.user.username}</span>
          <span className="block text-meta text-fg-muted">{member.user.displayName ?? "no display name"}</span>
          <span className="block font-mono text-meta text-fg-muted">{userId}</span>
        </>
      ),
      email: member.user.email,
      status: <StatePill label={status} tone={status === "ACTIVE" ? "success" : "warn"} />,
      joined: member.joinedAt,
      actions: (
        <div className="flex flex-col gap-control">
          <form method="post" action={memberStatusAction} className={FORM_STACK}>
            {status === "SUSPENDED" ? (
              <button type="submit" name="status" value="ACTIVE" className={ROW_BUTTON}>
                Reactivate
              </button>
            ) : (
              <button type="submit" name="status" value="SUSPENDED" className={ROW_BUTTON}>
                Suspend
              </button>
            )}
            <input type="hidden" name="userId" value={userId} />
          </form>
          <ActionResult params={params} form="status" target={userId} />
          <form method="post" action={removeMemberAction} className={FORM_STACK}>
            <button type="submit" className={ROW_BUTTON}>
              Remove
            </button>
            <input type="hidden" name="userId" value={userId} />
          </form>
          <ActionResult params={params} form="remove" target={userId} />
        </div>
      ),
    },
  };
}

export default async function MembersPage({
  searchParams,
}: {
  searchParams?: Promise<MembersSearch>;
}) {
  const params = (await searchParams) ?? {};
  const access = await adminAccess();
  if (access.kind !== "platform" && access.kind !== "tenant") {
    return (
      <>
        <ScreenHeader
          eyebrow="Administration"
          title="Members"
          purpose="Members of the selected tenant with their membership status, and the actions that add, suspend, reactivate and remove one."
        />
        <div className="mt-card max-w-prose">{accessNotice(access)}</div>
      </>
    );
  }
  if (access.tenant === null) {
    return (
      <>
        <ScreenHeader
          eyebrow="Administration"
          title="Members"
          purpose="Members of the selected tenant with their membership status, and the actions that add, suspend, reactivate and remove one."
        />
        <Panel title="Members" className="mt-card max-w-prose">
          <EmptyState
            title="No tenant selected"
            explanation="Members belong to one tenant. Choose the tenant on the scope page first."
          />
          <p className="mt-control text-body">
            <Link href="/scope" className={CHANGE_TENANT_LINK}>
              Choose the tenant
            </Link>
          </p>
        </Panel>
      </>
    );
  }

  const members = await listMembers(access);
  let list: ReactNode;
  if (members === null || !members.ok) {
    list = (
      <AvailabilityNotice
        code={members !== null && members.failure === "unreachable" ? "not-available" : "failed"}
        detail={
          members !== null && members.failure === "unreachable"
            ? "The identity service did not answer the member list, so no member is listed."
            : "The identity service refused the member list for this account, so no member is listed."
        }
      />
    );
  } else if (members.value.items.length === 0) {
    list = (
      <EmptyState
        title="No member yet"
        explanation={`Tenant ${access.tenant} has no member. Add an account below.`}
      />
    );
  } else {
    list = (
      <RecordTable
        caption={`Members of tenant ${access.tenant}`}
        columns={COLUMNS}
        rows={members.value.items.map((member) => memberRow(member, params))}
      />
    );
  }

  return (
    <>
      <ScreenHeader
        eyebrow="Administration"
        title="Members"
        purpose={`Members of tenant ${access.tenant} with their membership status, and the actions that add, suspend, reactivate and remove one.`}
      />
      <ActionResultNotice params={params} />
      <Panel title="Add a member" className="mt-card max-w-prose">
        <form method="post" action={addExistingMemberAction} className="flex flex-col gap-control">
          <label className="flex flex-col gap-tight text-meta text-fg-muted">
            <span>Account id of an existing account</span>
            <input name="userId" type="text" required className={FIELD} />
          </label>
          <button type="submit" className={BUTTON}>
            Add existing account
          </button>
          <ActionResult params={params} form="add-existing" />
        </form>
        <form method="post" action={addMemberAction} className="mt-card flex flex-col gap-control">
          <p className="text-body text-fg">Or create the account in this tenant:</p>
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
          <button type="submit" className={BUTTON}>
            Create and add account
          </button>
          <ActionResult params={params} form="add" />
        </form>
      </Panel>
      <Panel
        title={`Members of tenant ${access.tenant}`}
        meta={members !== null && members.ok ? `${String(members.value.total)} total` : undefined}
        className="mt-card"
      >
        {list}
      </Panel>
    </>
  );
}

async function addExistingMemberAction(formData: FormData): Promise<void> {
  "use server";
  const userId = String(formData.get("userId") ?? "");
  const outcome = await addExistingMember(userId);
  redirect(actionResultPath("/admin/members", "add-existing", undefined, outcome));
}

async function addMemberAction(formData: FormData): Promise<void> {
  "use server";
  const outcome = await addMember({
    username: String(formData.get("username") ?? ""),
    displayName: String(formData.get("displayName") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  redirect(actionResultPath("/admin/members", "add", undefined, outcome));
}

async function memberStatusAction(formData: FormData): Promise<void> {
  "use server";
  const status = formData.get("status");
  const userId = String(formData.get("userId") ?? "");
  const outcome =
    status === "ACTIVE" || status === "SUSPENDED"
      ? await setMemberStatus(userId, status)
      : { ok: false as const, code: "failed" as const, message: "Unknown membership status; nothing was changed." };
  redirect(actionResultPath("/admin/members", "status", userId, outcome));
}

async function removeMemberAction(formData: FormData): Promise<void> {
  "use server";
  const userId = String(formData.get("userId") ?? "");
  const outcome = await removeMember(userId);
  redirect(actionResultPath("/admin/members", "remove", userId, outcome));
}
