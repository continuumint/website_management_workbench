import "server-only";

import { randomUUID } from "node:crypto";

const CALL_TIMEOUT_MS = 15_000;

const LOGIN_DOCUMENT = `mutation L($i: AuthLoginInput!) { login(input: $i) { authToken refreshToken expiresIn user { id username email } requiresMfa mfaSessionToken mfaType mfaFactors { id type enabled } } }`;
const MFA_DOCUMENT = `mutation M($i: AuthMfaInput!) { loginWithMfa(input: $i) { authToken refreshToken expiresIn user { id username email } } }`;
const REFRESH_DOCUMENT = `mutation R($i: AuthRefreshInput!) { refreshToken(input: $i) { authToken refreshToken expiresIn user { id username email } } }`;
const LOGOUT_DOCUMENT = `mutation O($k: ID!) { logout(idempotencyKey: $k) }`;
const ME_DOCUMENT = `query Me { me { id username email status roles } }`;
const TENANTS_DOCUMENT = `query T($limit: Int, $offset: Int) { activeTenants(limit: $limit, offset: $offset) { items { id tenantName isPrimary } total limit offset } }`;
const MEMBERS_DOCUMENT = `query Members($tenantId: ID!, $limit: Int, $offset: Int) { tenantMembers(tenantId: $tenantId, limit: $limit, offset: $offset) { items { id status joinedAt isPrimary user { id username email displayName status } } total limit offset } }`;
const USERS_DOCUMENT = `query Users($first: Int, $after: String, $filter: UserFilterInput) { users(first: $first, after: $after, filter: $filter) { items { id username email displayName status } total limit offset } }`;
const ROLES_DOCUMENT = `query Roles($first: Int, $after: String, $filter: RoleFilterInput) { roles(first: $first, after: $after, filter: $filter) { edges { node { id code name status } } totalCount pageInfo { endCursor hasNextPage } } }`;
const USER_ROLES_DOCUMENT = `query UserRoles($userId: ID!) { userRoles(userId: $userId) }`;
const REGISTER_TENANT_DOCUMENT = `mutation RegisterTenant($k: ID!, $partId: ID!, $tenantName: String!) { registerTenant(idempotencyKey: $k, partId: $partId, tenantName: $tenantName) { id tenantName status } }`;
const CREATE_USER_DOCUMENT = `mutation CreateUser($k: ID!, $input: UserAdminCreateInput!) { createUser(idempotencyKey: $k, input: $input) { id username email displayName status } }`;
const ADD_MEMBER_DOCUMENT = `mutation AddMember($k: ID!, $tenantId: ID!, $userId: ID!) { addUserToTenant(idempotencyKey: $k, tenantId: $tenantId, userId: $userId) { tenantId userId status } }`;
const SET_MEMBER_STATUS_DOCUMENT = `mutation SetMemberStatus($k: ID!, $input: UserTenantStatusUpdateInput!) { updateUserTenantStatus(idempotencyKey: $k, input: $input) { tenantId userId status } }`;
const REMOVE_MEMBER_DOCUMENT = `mutation RemoveMember($k: ID!, $tenantId: ID!, $userId: ID!) { removeUserFromTenant(idempotencyKey: $k, tenantId: $tenantId, userId: $userId) }`;
const ENABLE_USER_DOCUMENT = `mutation EnableUser($k: ID!, $id: ID!) { enableUser(idempotencyKey: $k, id: $id) { id status } }`;
const DISABLE_USER_DOCUMENT = `mutation DisableUser($k: ID!, $id: ID!) { disableUser(idempotencyKey: $k, id: $id) { id status } }`;
const UNLOCK_USER_DOCUMENT = `mutation UnlockUser($k: ID!, $id: ID!) { unlockUser(idempotencyKey: $k, id: $id) { id status } }`;
const RESET_PASSWORD_DOCUMENT = `mutation ResetPassword($k: ID!, $id: ID!, $newPassword: String!) { adminResetPassword(idempotencyKey: $k, id: $id, newPassword: $newPassword) { id } }`;
const DELETE_USER_DOCUMENT = `mutation DeleteUser($k: ID!, $id: ID!) { deleteUser(idempotencyKey: $k, id: $id) { success } }`;
const ASSIGN_ROLE_DOCUMENT = `mutation AssignRole($k: ID!, $userId: ID!, $roleId: ID!) { assignUserRole(idempotencyKey: $k, userId: $userId, roleId: $roleId) { id } }`;
const REVOKE_ROLE_DOCUMENT = `mutation RevokeRole($k: ID!, $userId: ID!, $roleId: ID!) { revokeUserRole(idempotencyKey: $k, userId: $userId, roleId: $roleId) { id } }`;

export type Account = { id: string; username: string; email: string | null };
export type TokenPair = {
  accessToken: string;
  refreshToken: string;
  /** Lifetime of the access token in seconds. */
  expiresIn: number;
  account: Account;
};
export type MfaFactor = { id: string; type: string; enabled: boolean };
export type Tenant = { id: string; name: string; isPrimary: boolean };
export type TenantPage = { items: readonly Tenant[]; total: number };

/** The signed-in caller as `me` describes it: the account plus its status and platform role codes. */
export type Caller = Account & { status: string | null; roles: readonly string[] };

/** An account row of the `users` list or of a member's `user`. */
export type AdminAccount = {
  id: string;
  username: string;
  email: string | null;
  displayName: string | null;
  status: string | null;
};
export type AccountPage = { items: readonly AdminAccount[]; total: number };
export type Member = {
  id: string;
  userId: string;
  status: string | null;
  joinedAt: string | null;
  isPrimary: boolean;
  user: AdminAccount;
};
export type MemberPage = { items: readonly Member[]; total: number };
export type PlatformRole = { id: string; code: string; name: string | null; status: string | null };
export type PlatformRolePage = { items: readonly PlatformRole[]; total: number };
export type Membership = { tenantId: string | null; userId: string | null; status: string | null };
export type RegisteredTenant = { id: string; name: string | null; status: string | null };

export type UserFilter = { tenantId?: string; role?: string; search?: string };
export type CreateUserInput = {
  username: string;
  displayName: string;
  email: string;
  password: string;
  /** Only a platform admin may send it; the identity module refuses it for a tenant admin. */
  tenantId?: string;
};

/**
 * `unreachable`: the identity route gave no answer (transport failure or a
 * server error). `rejected`: it answered and granted nothing.
 */
export type IdentityFailure = "unreachable" | "rejected";
export type IdentityResult<T> = { ok: true; value: T } | { ok: false; failure: IdentityFailure };

/**
 * An administration call keeps the identity module's message: it says what
 * was wrong with the request, and the administrator needs to read it.
 */
export type AdminResult<T> =
  | { ok: true; value: T }
  | { ok: false; failure: IdentityFailure; message: string | null };

export type LoginResult =
  | { kind: "session"; pair: TokenPair }
  | { kind: "mfa"; mfaSessionToken: string; factors: readonly MfaFactor[] };

export type IdentityRequest = { url: string; headers: Readonly<Record<string, string>>; body: string };
export type IdentityResponse = { status: number; body: unknown };
export type IdentityTransport = (request: IdentityRequest) => Promise<IdentityResponse>;

type JsonObject = Record<string, unknown>;
type IdentityCall = {
  document: string;
  variables: JsonObject;
  accessToken?: string;
  partId: string | null;
};
type Paged = { limit?: number; offset?: number };

const REJECTED = { ok: false, failure: "rejected" } as const;
const UNREACHABLE = { ok: false, failure: "unreachable" } as const;
const REJECTED_MESSAGE = { ok: false, failure: "rejected", message: null } as const;
const UNREACHABLE_MESSAGE = { ok: false, failure: "unreachable", message: null } as const;
const ACCOUNT_PAGE_LIMIT = 200;
const MEMBER_PAGE_LIMIT = 200;

function identityUrl(): string {
  const raw = process.env.WMS_IDENTITY_URL;
  if (raw === undefined || raw.trim() === "") {
    throw new Error("WMS_IDENTITY_URL must hold the identity project's GraphQL route.");
  }
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    throw new Error("WMS_IDENTITY_URL must be an absolute http(s) URL.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("WMS_IDENTITY_URL must be an absolute http(s) URL.");
  }
  return raw.trim();
}

const fetchTransport: IdentityTransport = async ({ url, headers, body }) => {
  const response = await fetch(url, {
    method: "POST",
    headers,
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
  });
  let parsed: unknown = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }
  return { status: response.status, body: parsed };
};

async function send(
  call: IdentityCall,
  transport: IdentityTransport,
): Promise<IdentityResponse | null> {
  const url = identityUrl();
  const headers: Record<string, string> = { "content-type": "application/json" };
  // A token call made before a tenant is chosen sends no Part-Id: the identity
  // authorizer then uses the account's own membership, where any other id
  // would be refused.
  if (call.partId !== null) headers["Part-Id"] = call.partId;
  if (call.accessToken !== undefined) headers.Authorization = `Bearer ${call.accessToken}`;
  try {
    return await transport({
      url,
      headers,
      body: JSON.stringify({ query: call.document, variables: call.variables }),
    });
  } catch {
    return null;
  }
}

function recordOf(value: unknown): JsonObject | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

function settle<T>(
  response: IdentityResponse | null,
  read: (data: JsonObject) => T | null,
): IdentityResult<T> {
  if (response === null) return UNREACHABLE;
  const body = recordOf(response.body);
  const errors = body === null ? undefined : body.errors;
  if (Array.isArray(errors) && errors.length > 0) return REJECTED;
  if (response.status >= 500) return UNREACHABLE;
  if (response.status < 200 || response.status >= 300) return REJECTED;
  const data = body === null ? null : recordOf(body.data);
  const value = data === null ? null : read(data);
  return value === null ? REJECTED : { ok: true, value };
}

function settleWithMessage<T>(
  response: IdentityResponse | null,
  read: (data: JsonObject) => T | null,
): AdminResult<T> {
  if (response === null) return UNREACHABLE_MESSAGE;
  const body = recordOf(response.body);
  const errors = body === null ? undefined : body.errors;
  if (Array.isArray(errors) && errors.length > 0) {
    return { ok: false, failure: "rejected", message: text(recordOf(errors[0])?.message) };
  }
  if (response.status >= 500) return UNREACHABLE_MESSAGE;
  if (response.status < 200 || response.status >= 300) return REJECTED_MESSAGE;
  const data = body === null ? null : recordOf(body.data);
  const value = data === null ? null : read(data);
  return value === null ? REJECTED_MESSAGE : { ok: true, value };
}

function parseAccount(value: unknown): Account | null {
  const record = recordOf(value);
  const id = record === null ? null : text(record.id);
  const username = record === null ? null : text(record.username);
  if (record === null || id === null || username === null) return null;
  return { id, username, email: typeof record.email === "string" ? record.email : null };
}

function parseCaller(value: unknown): Caller | null {
  const account = parseAccount(value);
  if (account === null) return null;
  const record = recordOf(value);
  const roles = Array.isArray(record?.roles) ? record.roles.filter((code) => text(code) !== null) : [];
  return {
    ...account,
    status: text(record?.status),
    roles: roles.map((code) => String(code)),
  };
}

function parseAdminAccount(value: unknown): AdminAccount | null {
  const account = parseAccount(value);
  if (account === null) return null;
  const record = recordOf(value);
  return {
    ...account,
    displayName: text(record?.displayName),
    status: text(record?.status),
  };
}

function parsePair(value: unknown): TokenPair | null {
  const record = recordOf(value);
  if (record === null) return null;
  const accessToken = text(record.authToken);
  const refreshToken = text(record.refreshToken);
  const account = parseAccount(record.user);
  if (
    accessToken === null ||
    refreshToken === null ||
    typeof record.expiresIn !== "number" ||
    !Number.isFinite(record.expiresIn) ||
    record.expiresIn <= 0 ||
    account === null
  ) {
    return null;
  }
  return {
    accessToken,
    refreshToken,
    expiresIn: record.expiresIn,
    account,
  };
}

function parseFactors(value: unknown): readonly MfaFactor[] | null {
  if (value === null || value === undefined) return [];
  if (!Array.isArray(value)) return null;
  const factors: MfaFactor[] = [];
  for (const entry of value) {
    const record = recordOf(entry);
    const id = record === null ? null : text(record.id);
    const type = record === null ? null : text(record.type);
    if (record === null || id === null || type === null || typeof record.enabled !== "boolean") {
      return null;
    }
    factors.push({ id, type, enabled: record.enabled });
  }
  return factors;
}

function parseTenants(value: unknown): TenantPage | null {
  const record = recordOf(value);
  if (record === null || !Array.isArray(record.items)) return null;
  if (typeof record.total !== "number" || !Number.isFinite(record.total)) return null;
  const items: Tenant[] = [];
  for (const entry of record.items) {
    const item = recordOf(entry);
    const id = item === null ? null : text(item.id);
    const name = item === null ? null : text(item.tenantName);
    if (item === null || id === null || name === null || typeof item.isPrimary !== "boolean") {
      return null;
    }
    items.push({ id, name, isPrimary: item.isPrimary });
  }
  return { items, total: record.total };
}

function parseAccountPage(value: unknown): AccountPage | null {
  const record = recordOf(value);
  if (record === null || !Array.isArray(record.items)) return null;
  const total = typeof record.total === "number" && Number.isFinite(record.total) ? record.total : null;
  if (total === null) return null;
  const items: AdminAccount[] = [];
  for (const entry of record.items) {
    const account = parseAdminAccount(entry);
    if (account === null) return null;
    items.push(account);
  }
  return { items, total };
}

function parseMemberPage(value: unknown): MemberPage | null {
  const record = recordOf(value);
  if (record === null || !Array.isArray(record.items)) return null;
  const total = typeof record.total === "number" && Number.isFinite(record.total) ? record.total : null;
  if (total === null) return null;
  const items: Member[] = [];
  for (const entry of record.items) {
    const item = recordOf(entry);
    const id = item === null ? null : text(item.id);
    const user = item === null ? null : parseAdminAccount(item.user);
    if (item === null || id === null || user === null || typeof item.isPrimary !== "boolean") {
      return null;
    }
    items.push({
      id,
      userId: user.id,
      status: text(item.status),
      joinedAt: text(item.joinedAt),
      isPrimary: item.isPrimary,
      user,
    });
  }
  return { items, total };
}

function parseRolePage(value: unknown): PlatformRolePage | null {
  const record = recordOf(value);
  const edges = record === null || !Array.isArray(record.edges) ? null : record.edges;
  const totalCount = record === null ? undefined : record.totalCount;
  const total = typeof totalCount === "number" && Number.isFinite(totalCount) ? totalCount : null;
  if (edges === null || total === null) return null;
  const items: PlatformRole[] = [];
  for (const entry of edges) {
    const node = recordOf(recordOf(entry)?.node);
    const id = node === null ? null : text(node.id);
    const code = node === null ? null : text(node.code);
    if (node === null || id === null || code === null) return null;
    items.push({ id, code, name: text(node.name), status: text(node.status) });
  }
  return { items, total };
}

function parseRoleCodes(value: unknown): readonly string[] | null {
  if (!Array.isArray(value)) return null;
  const codes: string[] = [];
  for (const entry of value) {
    const code = text(entry);
    if (code === null) return null;
    codes.push(code);
  }
  return codes;
}

function parseMembership(value: unknown): Membership | null {
  const record = recordOf(value);
  if (record === null) return null;
  return { tenantId: text(record.tenantId), userId: text(record.userId), status: text(record.status) };
}

function parseRegisteredTenant(value: unknown): RegisteredTenant | null {
  const record = recordOf(value);
  const id = record === null ? null : text(record.id);
  if (record === null || id === null) return null;
  return { id, name: text(record.tenantName), status: text(record.status) };
}

function readLogin(data: JsonObject): LoginResult | null {
  const record = recordOf(data.login);
  if (record === null) return null;
  if (record.requiresMfa === true) {
    const mfaSessionToken = text(record.mfaSessionToken);
    const factors = parseFactors(record.mfaFactors);
    if (mfaSessionToken === null || factors === null) return null;
    return { kind: "mfa", mfaSessionToken, factors };
  }
  const pair = parsePair(record);
  return pair === null ? null : { kind: "session", pair };
}

function parseStatusResult(value: unknown): string | null {
  const record = recordOf(value);
  if (record === null || text(record.id) === null) return null;
  return text(record.status);
}

export async function login(
  credentials: { email: string; password: string },
  transport: IdentityTransport = fetchTransport,
): Promise<IdentityResult<LoginResult>> {
  const response = await send(
    { document: LOGIN_DOCUMENT, variables: { i: credentials }, partId: randomUUID() },
    transport,
  );
  return settle(response, readLogin);
}

export async function loginWithMfa(
  input: { sessionToken: string; code: string },
  transport: IdentityTransport = fetchTransport,
): Promise<IdentityResult<TokenPair>> {
  const response = await send(
    { document: MFA_DOCUMENT, variables: { i: input }, partId: randomUUID() },
    transport,
  );
  return settle(response, (data) => parsePair(data.loginWithMfa));
}

export async function refreshToken(
  token: string,
  transport: IdentityTransport = fetchTransport,
): Promise<IdentityResult<TokenPair>> {
  const response = await send(
    {
      document: REFRESH_DOCUMENT,
      variables: { i: { refreshToken: token } },
      partId: randomUUID(),
    },
    transport,
  );
  return settle(response, (data) => parsePair(data.refreshToken));
}

export async function logout(
  accessToken: string,
  partId: string | null,
  transport: IdentityTransport = fetchTransport,
): Promise<IdentityResult<true>> {
  const response = await send(
    { document: LOGOUT_DOCUMENT, variables: { k: randomUUID() }, accessToken, partId },
    transport,
  );
  return settle(response, (data) => (data.logout === true ? true : null));
}

export async function me(
  accessToken: string,
  partId: string | null,
  transport: IdentityTransport = fetchTransport,
): Promise<IdentityResult<Caller>> {
  const response = await send(
    { document: ME_DOCUMENT, variables: {}, accessToken, partId },
    transport,
  );
  return settle(response, (data) => parseCaller(data.me));
}

export async function activeTenants(
  accessToken: string,
  partId: string | null,
  page: Paged = {},
  transport: IdentityTransport = fetchTransport,
): Promise<IdentityResult<TenantPage>> {
  const response = await send(
    {
      document: TENANTS_DOCUMENT,
      variables: { limit: page.limit, offset: page.offset },
      accessToken,
      partId,
    },
    transport,
  );
  return settle(response, (data) => parseTenants(data.activeTenants));
}

export async function tenantMembers(
  accessToken: string,
  partId: string | null,
  tenantId: string,
  page: Paged = {},
  transport: IdentityTransport = fetchTransport,
): Promise<IdentityResult<MemberPage>> {
  const response = await send(
    {
      document: MEMBERS_DOCUMENT,
      variables: {
        tenantId,
        limit: page.limit ?? MEMBER_PAGE_LIMIT,
        offset: page.offset ?? 0,
      },
      accessToken,
      partId,
    },
    transport,
  );
  return settle(response, (data) => parseMemberPage(data.tenantMembers));
}

export async function users(
  accessToken: string,
  partId: string | null,
  filter: UserFilter = {},
  page: Paged = {},
  transport: IdentityTransport = fetchTransport,
): Promise<IdentityResult<AccountPage>> {
  const variables: JsonObject = { filter, first: page.limit ?? ACCOUNT_PAGE_LIMIT, after: String(page.offset ?? 0) };
  const response = await send({ document: USERS_DOCUMENT, variables, accessToken, partId }, transport);
  return settle(response, (data) => parseAccountPage(data.users));
}

export async function roles(
  accessToken: string,
  partId: string | null,
  filter: { code?: string; status?: string; name?: string } = {},
  transport: IdentityTransport = fetchTransport,
): Promise<IdentityResult<PlatformRolePage>> {
  const response = await send(
    { document: ROLES_DOCUMENT, variables: { filter, first: 100, after: null }, accessToken, partId },
    transport,
  );
  return settle(response, (data) => parseRolePage(data.roles));
}

export async function userRoles(
  accessToken: string,
  partId: string | null,
  userId: string,
  transport: IdentityTransport = fetchTransport,
): Promise<IdentityResult<readonly string[]>> {
  const response = await send(
    { document: USER_ROLES_DOCUMENT, variables: { userId }, accessToken, partId },
    transport,
  );
  return settle(response, (data) => parseRoleCodes(data.userRoles));
}

export async function registerTenant(
  accessToken: string,
  partId: string | null,
  tenant: { partId: string; tenantName: string },
  transport: IdentityTransport = fetchTransport,
): Promise<AdminResult<RegisteredTenant>> {
  const response = await send(
    {
      document: REGISTER_TENANT_DOCUMENT,
      variables: { k: randomUUID(), partId: tenant.partId, tenantName: tenant.tenantName },
      accessToken,
      partId,
    },
    transport,
  );
  return settleWithMessage(response, (data) => parseRegisteredTenant(data.registerTenant));
}

export async function createUser(
  accessToken: string,
  partId: string | null,
  input: CreateUserInput,
  transport: IdentityTransport = fetchTransport,
): Promise<AdminResult<AdminAccount>> {
  const response = await send(
    { document: CREATE_USER_DOCUMENT, variables: { k: randomUUID(), input }, accessToken, partId },
    transport,
  );
  return settleWithMessage(response, (data) => parseAdminAccount(data.createUser));
}

export async function addUserToTenant(
  accessToken: string,
  partId: string | null,
  member: { tenantId: string; userId: string },
  transport: IdentityTransport = fetchTransport,
): Promise<AdminResult<Membership>> {
  const response = await send(
    {
      document: ADD_MEMBER_DOCUMENT,
      variables: { k: randomUUID(), ...member },
      accessToken,
      partId,
    },
    transport,
  );
  return settleWithMessage(response, (data) => parseMembership(data.addUserToTenant));
}

export async function updateUserTenantStatus(
  accessToken: string,
  partId: string | null,
  input: { tenantId: string; userId: string; status: "ACTIVE" | "SUSPENDED" },
  transport: IdentityTransport = fetchTransport,
): Promise<AdminResult<Membership>> {
  const response = await send(
    { document: SET_MEMBER_STATUS_DOCUMENT, variables: { k: randomUUID(), input }, accessToken, partId },
    transport,
  );
  return settleWithMessage(response, (data) => parseMembership(data.updateUserTenantStatus));
}

export async function removeUserFromTenant(
  accessToken: string,
  partId: string | null,
  member: { tenantId: string; userId: string },
  transport: IdentityTransport = fetchTransport,
): Promise<AdminResult<true>> {
  const response = await send(
    {
      document: REMOVE_MEMBER_DOCUMENT,
      variables: { k: randomUUID(), ...member },
      accessToken,
      partId,
    },
    transport,
  );
  return settleWithMessage(response, (data) => (data.removeUserFromTenant === true ? true : null));
}

export async function setAccountStatus(
  accessToken: string,
  partId: string | null,
  action: "enable" | "disable" | "unlock",
  userId: string,
  transport: IdentityTransport = fetchTransport,
): Promise<AdminResult<{ id: string; status: string | null }>> {
  const document = {
    enable: ENABLE_USER_DOCUMENT,
    disable: DISABLE_USER_DOCUMENT,
    unlock: UNLOCK_USER_DOCUMENT,
  }[action];
  const field = { enable: "enableUser", disable: "disableUser", unlock: "unlockUser" }[action];
  const response = await send(
    { document, variables: { k: randomUUID(), id: userId }, accessToken, partId },
    transport,
  );
  return settleWithMessage(response, (data) => {
    const status = parseStatusResult(data[field]);
    return status === null ? null : { id: userId, status };
  });
}

export async function adminResetPassword(
  accessToken: string,
  partId: string | null,
  userId: string,
  newPassword: string,
  transport: IdentityTransport = fetchTransport,
): Promise<AdminResult<{ id: string }>> {
  const response = await send(
    {
      document: RESET_PASSWORD_DOCUMENT,
      variables: { k: randomUUID(), id: userId, newPassword },
      accessToken,
      partId,
    },
    transport,
  );
  return settleWithMessage(response, (data) => (text(recordOf(data.adminResetPassword)?.id) === null ? null : { id: userId }));
}

export async function deleteUser(
  accessToken: string,
  partId: string | null,
  userId: string,
  transport: IdentityTransport = fetchTransport,
): Promise<AdminResult<{ id: string }>> {
  const response = await send(
    { document: DELETE_USER_DOCUMENT, variables: { k: randomUUID(), id: userId }, accessToken, partId },
    transport,
  );
  return settleWithMessage(response, (data) =>
    recordOf(data.deleteUser)?.success === true ? { id: userId } : null,
  );
}

export async function assignUserRole(
  accessToken: string,
  partId: string | null,
  assignment: { userId: string; roleId: string },
  transport: IdentityTransport = fetchTransport,
): Promise<AdminResult<{ id: string }>> {
  const response = await send(
    {
      document: ASSIGN_ROLE_DOCUMENT,
      variables: { k: randomUUID(), ...assignment },
      accessToken,
      partId,
    },
    transport,
  );
  return settleWithMessage(response, (data) => {
    const id = text(recordOf(data.assignUserRole)?.id);
    return id === null ? null : { id };
  });
}

export async function revokeUserRole(
  accessToken: string,
  partId: string | null,
  assignment: { userId: string; roleId: string },
  transport: IdentityTransport = fetchTransport,
): Promise<AdminResult<{ id: string }>> {
  const response = await send(
    {
      document: REVOKE_ROLE_DOCUMENT,
      variables: { k: randomUUID(), ...assignment },
      accessToken,
      partId,
    },
    transport,
  );
  return settleWithMessage(response, (data) => {
    const id = text(recordOf(data.revokeUserRole)?.id);
    return id === null ? null : { id };
  });
}
