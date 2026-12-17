import "server-only";

import { randomUUID } from "node:crypto";

import { createTenant as engineCreateTenant } from "@/server/engine";
import {
  activeTenants,
  addUserToTenant,
  adminResetPassword,
  type AccountPage,
  type AdminAccount,
  type AdminResult,
  assignUserRole,
  type Caller,
  createUser,
  deleteUser,
  type IdentityFailure,
  type IdentityResult,
  type MemberPage,
  me,
  registerTenant,
  removeUserFromTenant,
  roles,
  revokeUserRole,
  setAccountStatus,
  tenantMembers,
  type TenantPage,
  updateUserTenantStatus,
  userRoles,
  users,
} from "@/server/identity";
import { signedInCall } from "@/server/session";

export const PLATFORM_ADMIN_ROLE = "platform:super_admin";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const HMAC_REF_PREFIX = "wme-hmac";

export const ADMIN_DENIED_REASON =
  "The identity service did not confirm a platform administrator or tenant administrator right for this account, so this screen is not available to it.";
const IDENTITY_SILENT_REASON =
  "The identity service did not answer, so the right of this account could not be read and nothing was changed.";

/**
 * What the identity service says about the caller of one request. `none`:
 * no signed-in session, or an account that is neither administrator.
 * `unavailable`: `me` or the membership read did not answer, or refused the
 * token. The access token stays on the server and is never rendered.
 */
export type AdminAccess =
  | { kind: "none" }
  | { kind: "unavailable"; failure: "unreachable" | "rejected" }
  | { kind: "platform"; accessToken: string; tenant: string | null; account: Caller }
  | { kind: "tenant"; accessToken: string; tenant: string; account: Caller };

type SignedAccess = Extract<AdminAccess, { kind: "platform" | "tenant" }>;
/** The failure half of an identity call; plain reads carry no server message. */
type Refusal = { ok: false; failure: IdentityFailure; message?: string | null };
type NewAccount = { username: string; displayName: string; email: string; password: string };

export type AdminFailure = {
  ok: false;
  code: "permission-denied" | "not-available" | "failed";
  message: string;
};

/** The result of one administration action, worded for the administrator. */
export type AdminOutcome = { ok: true; message: string } | AdminFailure;

/** A list read with the reason it failed, worded for the administrator. */
export type ListResult<T> =
  | { ok: true; value: T }
  | { ok: false; failure: "unreachable" | "rejected"; message: string };

/** A tenant creation; `partition` names the partition the engine was asked for, once it was asked. */
export type TenantCreation =
  | { ok: true; message: string; partition: string; replayed: boolean }
  | {
      ok: false;
      code: "permission-denied" | "not-available" | "failed";
      message: string;
      partition: string | null;
    };

const DENIED: AdminFailure = { ok: false, code: "permission-denied", message: ADMIN_DENIED_REASON };
const SILENT: AdminFailure = { ok: false, code: "not-available", message: IDENTITY_SILENT_REASON };

/**
 * Decides the caller's rights from the session and from `me`: the platform
 * role code in the `me` result makes a platform administrator; any other
 * account is a tenant administrator of the selected tenant exactly when the
 * membership read of that tenant succeeds for it. Nothing from a form takes
 * part in this decision.
 */
export async function adminAccess(): Promise<AdminAccess> {
  const call = await signedInCall();
  if (call === null) return { kind: "none" };
  const who = await me(call.accessToken, call.tenant);
  if (!who.ok) return { kind: "unavailable", failure: who.failure };
  if (who.value.roles.includes(PLATFORM_ADMIN_ROLE)) {
    return { kind: "platform", accessToken: call.accessToken, tenant: call.tenant, account: who.value };
  }
  if (call.tenant === null) return { kind: "none" };
  const members = await tenantMembers(call.accessToken, call.tenant, call.tenant, { limit: 1 });
  if (!members.ok) {
    return members.failure === "unreachable" ? { kind: "unavailable", failure: "unreachable" } : { kind: "none" };
  }
  return { kind: "tenant", accessToken: call.accessToken, tenant: call.tenant, account: who.value };
}

type Grant = { access: SignedAccess } | { outcome: AdminFailure };

async function grant(scope: "platform" | "both"): Promise<Grant> {
  const access = await adminAccess();
  if (access.kind === "platform" || access.kind === "tenant") {
    return scope === "platform" && access.kind !== "platform" ? { outcome: DENIED } : { access };
  }
  if (access.kind === "unavailable") return { outcome: access.failure === "unreachable" ? SILENT : DENIED };
  return { outcome: DENIED };
}

function refused(result: Refusal, action: string): AdminOutcome {
  if (result.failure === "unreachable") {
    return { ok: false, code: "not-available", message: `The identity service did not answer, so ${action} was not completed.` };
  }
  return {
    ok: false,
    code: "failed",
    message: result.message ?? `The identity service refused ${action} and gave no reason.`,
  };
}

function listRefused(result: { failure: IdentityFailure }, what: string): ListResult<never> {
  if (result.failure === "unreachable") {
    return { ok: false, failure: "unreachable", message: `The identity service did not answer the ${what}, so nothing is listed.` };
  }
  return { ok: false, failure: "rejected", message: `The identity service refused the ${what} for this account, so nothing is listed.` };
}

function trimmed(value: string): string | null {
  const text = value.trim();
  return text === "" ? null : text;
}

function missing(fields: string, when: string): AdminOutcome {
  return { ok: false, code: "failed", message: `Type ${fields} ${when}.` };
}

const NO_TENANT_FOR_MEMBERS: AdminOutcome = {
  ok: false,
  code: "failed",
  message: "Choose a tenant on the scope page before changing its members.",
};

export async function listRegisteredTenants(access: SignedAccess): Promise<IdentityResult<TenantPage>> {
  return activeTenants(access.accessToken, access.tenant);
}

/** Every account for a platform admin; the members of the selected tenant for a tenant admin. */
export async function listAccounts(access: SignedAccess): Promise<IdentityResult<AccountPage>> {
  return users(access.accessToken, access.tenant, access.kind === "tenant" ? { tenantId: access.tenant } : {});
}

export async function listMembers(access: SignedAccess): Promise<IdentityResult<MemberPage> | null> {
  if (access.tenant === null) return null;
  return tenantMembers(access.accessToken, access.tenant, access.tenant);
}

export async function listPlatformAdmins(
  access: SignedAccess,
): Promise<ListResult<{ roleId: string; items: readonly AdminAccount[] }>> {
  const role = await platformRoleId(access);
  if (!role.ok) return listRefused(role, "platform role list");
  const holders = await users(access.accessToken, access.tenant, { role: PLATFORM_ADMIN_ROLE });
  if (!holders.ok) return listRefused(holders, "list of platform administrators");
  return { ok: true, value: { roleId: role.value.id, items: holders.value.items } };
}

async function platformRoleId(access: SignedAccess): Promise<AdminResult<{ id: string }>> {
  const platformRoles = await roles(access.accessToken, access.tenant, { code: PLATFORM_ADMIN_ROLE });
  if (!platformRoles.ok) return { ok: false, failure: platformRoles.failure, message: null };
  const role = platformRoles.value.items.find((entry) => entry.code === PLATFORM_ADMIN_ROLE);
  return role === undefined
    ? { ok: false, failure: "rejected", message: "The identity service lists no platform:super_admin role, so no account can hold or be given it." }
    : { ok: true, value: { id: role.id } };
}

async function createAccountIn(access: SignedAccess, input: NewAccount, tenantId: string | null): Promise<AdminOutcome> {
  const username = trimmed(input.username);
  const displayName = trimmed(input.displayName);
  const email = trimmed(input.email);
  if (username === null || displayName === null || email === null || input.password === "") {
    return missing("a username, a display name, an email and a password", "for the new account");
  }
  // The identity module refuses a tenantId from a tenant admin and joins the
  // new account to that admin's selected tenant itself; the membership is
  // then repeated with addUserToTenant, which replays an existing membership.
  // A platform admin may name the tenant in the input, and the identity
  // module joins the account to it.
  const created = await createUser(
    access.accessToken,
    access.tenant,
    access.kind === "platform" && tenantId !== null
      ? { username, displayName, email, password: input.password, tenantId }
      : { username, displayName, email, password: input.password },
  );
  if (!created.ok) return refused(created, "the account creation");
  if (access.kind === "tenant") {
    const joined = await addUserToTenant(access.accessToken, access.tenant, {
      tenantId: tenantId ?? access.tenant,
      userId: created.value.id,
    });
    if (!joined.ok) {
      const why =
        joined.failure === "unreachable"
          ? "the identity service did not answer"
          : (joined.message ?? "the identity service refused");
      return {
        ok: false,
        code: joined.failure === "unreachable" ? "not-available" : "failed",
        message: `Account ${created.value.username} was created, but it was not joined to tenant ${access.tenant}: ${why}. Add it again from the members screen.`,
      };
    }
  }
  return {
    ok: true,
    message:
      tenantId === null
        ? `Account ${created.value.username} created. It belongs to no tenant.`
        : `Account ${created.value.username} created and joined tenant ${tenantId}.`,
  };
}

export async function createAccount(form: NewAccount & { tenantId: string | null }): Promise<AdminOutcome> {
  const granted = await grant("both");
  if ("outcome" in granted) return granted.outcome;
  const access = granted.access;
  return createAccountIn(access, form, access.kind === "tenant" ? access.tenant : trimmed(form.tenantId ?? ""));
}

export async function addMember(form: NewAccount): Promise<AdminOutcome> {
  const granted = await grant("both");
  if ("outcome" in granted) return granted.outcome;
  if (granted.access.tenant === null) return NO_TENANT_FOR_MEMBERS;
  return createAccountIn(granted.access, form, granted.access.tenant);
}

export async function addExistingMember(userId: string): Promise<AdminOutcome> {
  const granted = await grant("both");
  if ("outcome" in granted) return granted.outcome;
  const access = granted.access;
  if (access.tenant === null) return NO_TENANT_FOR_MEMBERS;
  const id = trimmed(userId);
  if (id === null) return missing("the account id", "to add");
  const joined = await addUserToTenant(access.accessToken, access.tenant, { tenantId: access.tenant, userId: id });
  if (!joined.ok) return refused(joined, "the request to add the member");
  return { ok: true, message: `Account ${id} is a member of tenant ${access.tenant} with status ${joined.value.status ?? "ACTIVE"}.` };
}

export async function setAccountState(
  action: "enable" | "disable" | "unlock",
  userId: string,
): Promise<AdminOutcome> {
  const granted = await grant("both");
  if ("outcome" in granted) return granted.outcome;
  const id = trimmed(userId);
  if (id === null) return missing("the account id", "to act on");
  const result = await setAccountStatus(granted.access.accessToken, granted.access.tenant, action, id);
  if (!result.ok) return refused(result, `the request to ${action} the account`);
  const state = result.value.status ?? (action === "unlock" ? "ACTIVE" : `${action}d`.toUpperCase());
  return { ok: true, message: `Account ${id} is ${state}.` };
}

export async function resetAccountPassword(userId: string, newPassword: string): Promise<AdminOutcome> {
  const granted = await grant("both");
  if ("outcome" in granted) return granted.outcome;
  const id = trimmed(userId);
  if (id === null) return missing("the account id", "to act on");
  if (newPassword === "") return missing("the new password", "for the account");
  const result = await adminResetPassword(granted.access.accessToken, granted.access.tenant, id, newPassword);
  if (!result.ok) return refused(result, "the password reset");
  return { ok: true, message: `The password of account ${id} was reset.` };
}

export async function deleteAccount(userId: string, confirmed: boolean): Promise<AdminOutcome> {
  const granted = await grant("both");
  if ("outcome" in granted) return granted.outcome;
  if (!confirmed) {
    return { ok: false, code: "failed", message: "Tick the confirmation before deleting the account; nothing was deleted." };
  }
  const id = trimmed(userId);
  if (id === null) return missing("the account id", "to act on");
  const result = await deleteUser(granted.access.accessToken, granted.access.tenant, id);
  if (!result.ok) return refused(result, "the account deletion");
  return { ok: true, message: `Account ${id} is deleted and its sessions are ended.` };
}

export async function setMemberStatus(userId: string, status: "ACTIVE" | "SUSPENDED"): Promise<AdminOutcome> {
  const granted = await grant("both");
  if ("outcome" in granted) return granted.outcome;
  const access = granted.access;
  if (access.tenant === null) return NO_TENANT_FOR_MEMBERS;
  const id = trimmed(userId);
  if (id === null) return missing("the account id", "to act on");
  const result = await updateUserTenantStatus(access.accessToken, access.tenant, {
    tenantId: access.tenant,
    userId: id,
    status,
  });
  if (!result.ok) return refused(result, `the request to set the member ${status.toLowerCase()}`);
  return { ok: true, message: `The membership of account ${id} is ${result.value.status ?? status}.` };
}

export async function removeMember(userId: string): Promise<AdminOutcome> {
  const granted = await grant("both");
  if ("outcome" in granted) return granted.outcome;
  const access = granted.access;
  if (access.tenant === null) return NO_TENANT_FOR_MEMBERS;
  const id = trimmed(userId);
  if (id === null) return missing("the account id", "to act on");
  const result = await removeUserFromTenant(access.accessToken, access.tenant, {
    tenantId: access.tenant,
    userId: id,
  });
  if (!result.ok) return refused(result, "the request to remove the member");
  return { ok: true, message: `Account ${id} is removed from tenant ${access.tenant}.` };
}

export async function assignPlatformRole(userId: string): Promise<AdminOutcome> {
  const granted = await grant("platform");
  if ("outcome" in granted) return granted.outcome;
  const id = trimmed(userId);
  if (id === null) return missing("the account id", "to give the platform role");
  const role = await platformRoleId(granted.access);
  if (!role.ok) return refused(role, "platform role lookup");
  const held = await userRoles(granted.access.accessToken, granted.access.tenant, id);
  if (!held.ok) return refused(held, "role lookup of the account");
  if (held.value.includes(PLATFORM_ADMIN_ROLE)) {
    return { ok: true, message: `Account ${id} already holds the platform role.` };
  }
  const assigned = await assignUserRole(granted.access.accessToken, granted.access.tenant, {
    userId: id,
    roleId: role.value.id,
  });
  if (!assigned.ok) return refused(assigned, "the role assignment");
  return { ok: true, message: `Account ${id} now holds the platform role.` };
}

export async function revokePlatformRole(userId: string): Promise<AdminOutcome> {
  const granted = await grant("platform");
  if ("outcome" in granted) return granted.outcome;
  const id = trimmed(userId);
  if (id === null) return missing("the account id", "to revoke the platform role from");
  if (id === granted.access.account.id) {
    return {
      ok: false,
      code: "failed",
      message: "A platform administrator cannot revoke the platform role from their own account; nothing was changed.",
    };
  }
  const role = await platformRoleId(granted.access);
  if (!role.ok) return refused(role, "platform role lookup");
  const revoked = await revokeUserRole(granted.access.accessToken, granted.access.tenant, {
    userId: id,
    roleId: role.value.id,
  });
  if (!revoked.ok) return refused(revoked, "the role revocation");
  return { ok: true, message: `Account ${id} no longer holds the platform role.` };
}

/**
 * Creates a tenant in the plan's order: the engine provisions the partition
 * first, and only when it answers without error is the tenant registered
 * with the identity service under the same partition id. `partition` names
 * a partition the engine already holds from an earlier attempt; a new UUID
 * is generated when it is absent or not a UUID.
 */
export async function createTenant(tenantName: string, partition?: string | null): Promise<TenantCreation> {
  const granted = await grant("platform");
  if ("outcome" in granted) return { ...granted.outcome, partition: null };
  const name = trimmed(tenantName);
  if (name === null) return { ok: false, code: "failed", message: "Type a tenant name.", partition: null };
  const partId =
    partition !== undefined && partition !== null && UUID.test(partition) ? partition : randomUUID();
  const engine = await engineCreateTenant(partId, name, `${HMAC_REF_PREFIX}/${partId}`, granted.access.accessToken);
  if (!engine.ok) {
    return {
      ok: false,
      code: engine.failure === "unreachable" ? "not-available" : "failed",
      message:
        engine.message ??
        (engine.failure === "unreachable"
          ? "The engine did not answer, so the tenant was not created and nothing was registered."
          : "The engine refused to create the tenant."),
      partition: partId,
    };
  }
  const registered = await registerTenant(granted.access.accessToken, granted.access.tenant, {
    partId: partId,
    tenantName: name,
  });
  if (!registered.ok) {
    const why =
      registered.failure === "unreachable"
        ? "The identity service did not answer, so the tenant was not registered."
        : (registered.message ?? "The identity service refused to register the tenant.");
    return {
      ok: false,
      code: registered.failure === "unreachable" ? "not-available" : "failed",
      message: `${why} The engine holds a tenant for partition ${partId}; repeating the same name for that partition is safe, because the engine replays the tenant it already holds.`,
      partition: partId,
    };
  }
  const replayed = engine.replayed ? " The engine replayed the tenant it already held for this partition." : "";
  return {
    ok: true,
    message: `Tenant ${registered.value.name ?? name} is registered with partition id ${partId}.${replayed}`,
    partition: partId,
    replayed: engine.replayed,
  };
}
