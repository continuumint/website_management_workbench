import { vi } from "vitest";

export type IdentityCall = {
  url: string;
  headers: Record<string, string>;
  query: string;
  variables: Record<string, unknown>;
};

/** Answer that makes the stubbed transport fail, as a dropped connection does. */
export const OFFLINE = Symbol("offline");

/** Answers one operation; `url` tells the identity route from the engine route. */
type Answer = (operation: string, variables: Record<string, unknown>, url: string) => unknown;

/** Fictional account, token pair and tenant list shared by the session tests. */
export const ACCOUNT = { id: "account-1", username: "Ada Admin", email: "ada@example.test" };
export const ACCESS_TOKEN = "fictional-access-token-1";
export const REFRESH_TOKEN = "fictional-refresh-token-1";
export const TOKEN_PAIR = {
  authToken: ACCESS_TOKEN,
  refreshToken: REFRESH_TOKEN,
  expiresIn: 3600,
  user: ACCOUNT,
};
export const MFA_SESSION_TOKEN = "fictional-mfa-session-token";
export const MFA_FACTORS = [{ id: "factor-1", type: "TOTP", enabled: true }];
export const TENANTS = [
  { id: "tenant-a", tenantName: "Tenant A", isPrimary: true },
  { id: "tenant-b", tenantName: "Tenant B", isPrimary: false },
];
export const PLATFORM_ADMIN_ROLE = "platform:super_admin";
/** The signed-in account as the administration calls see it. */
export const ACCOUNT_ROW = { ...ACCOUNT, displayName: "Ada Admin", status: "ACTIVE" };
export const PLATFORM_ROLE = {
  id: "role-1",
  code: PLATFORM_ADMIN_ROLE,
  name: "Platform super admin",
  status: "ACTIVE",
};
export const MEMBER = {
  id: "membership-1",
  status: "ACTIVE",
  joinedAt: "2026-12-16T10:00:00Z",
  isPrimary: false,
  user: ACCOUNT_ROW,
};
export const NEW_ACCOUNT = {
  id: "account-2",
  username: "Bob Builder",
  email: "bob@example.test",
  displayName: "Bob",
  status: "ACTIVE",
};
export const IDENTITY_URL = "http://identity.test/wmi-local/identity_graphql";
export const ENGINE_URL = "http://engine.test/wme-local/website_management_graphql";

/** The `me` answer for an account holding the platform role. */
export function platformCaller() {
  return { data: { me: { ...ACCOUNT_ROW, roles: [PLATFORM_ADMIN_ROLE] } } };
}

function page<T>(items: T[], total = items.length) {
  return { items, total, limit: 200, offset: 0 };
}

export function defaultIdentityAnswers(overrides: Record<string, unknown> = {}): Answer {
  return (operation) => {
    if (operation in overrides) return overrides[operation];
    switch (operation) {
      case "login":
      case "loginWithMfa":
        return { data: { [operation]: TOKEN_PAIR } };
      case "refreshToken":
        return {
          data: {
            refreshToken: {
              ...TOKEN_PAIR,
              authToken: "fictional-access-token-2",
              refreshToken: "fictional-refresh-token-2",
            },
          },
        };
      case "logout":
        return { data: { logout: true } };
      case "me":
        return { data: { me: ACCOUNT_ROW } };
      case "activeTenants":
        return { data: { activeTenants: page(TENANTS, TENANTS.length) } };
      case "tenantMembers":
        return { data: { tenantMembers: page([MEMBER]) } };
      case "users":
        return { data: { users: page([ACCOUNT_ROW]) } };
      case "roles":
        return {
          data: {
            roles: {
              edges: [{ node: PLATFORM_ROLE }],
              totalCount: 1,
              pageInfo: { endCursor: null, hasNextPage: false },
            },
          },
        };
      case "userRoles":
        return { data: { userRoles: [] } };
      case "registerTenant":
        return { data: { registerTenant: { id: "tenant-c", tenantName: "Tenant C", status: "ACTIVE" } } };
      case "createUser":
        return { data: { createUser: NEW_ACCOUNT } };
      case "addUserToTenant":
        return { data: { addUserToTenant: { tenantId: "tenant-b", userId: NEW_ACCOUNT.id, status: "ACTIVE" } } };
      case "updateUserTenantStatus":
        return {
          data: { updateUserTenantStatus: { tenantId: "tenant-b", userId: NEW_ACCOUNT.id, status: "SUSPENDED" } },
        };
      case "removeUserFromTenant":
        return { data: { removeUserFromTenant: true } };
      case "enableUser":
      case "disableUser":
      case "unlockUser":
        return { data: { [operation]: { id: NEW_ACCOUNT.id, status: "ACTIVE" } } };
      case "adminResetPassword":
        return { data: { adminResetPassword: { id: NEW_ACCOUNT.id } } };
      case "deleteUser":
        return { data: { deleteUser: { success: true } } };
      case "assignUserRole":
      case "revokeUserRole":
        return { data: { [operation]: { id: NEW_ACCOUNT.id } } };
      default:
        throw new Error(`No fictional answer for identity operation ${operation}`);
    }
  };
}

/** The engine's answer to `createTenant` for a partition it holds already or provisions now. */
export function engineTenantAnswer(replayed = false) {
  return {
    data: {
      createTenant: {
        tenant: { partitionKey: "wme-local#new", tenantUuid: "tenant-uuid", tenantName: "New", status: "active" },
        replayed,
        error: null,
      },
    },
  };
}

/**
 * Replaces global `fetch` with a scripted identity route and returns the
 * calls it received. The answer sees the route URL, so one stub can serve the
 * engine route too.
 */
export function stubIdentityRoute(answer: Answer): IdentityCall[] {
  const calls: IdentityCall[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as { query: string; variables: Record<string, unknown> };
      // The documents name their operations L, M, R, O, Me and T; the root
      // field is the first word after the opening brace.
      const operation = /\{\s*(\w+)/.exec(body.query)?.[1] ?? "";
      calls.push({
        url: String(url),
        headers: (init.headers ?? {}) as Record<string, string>,
        query: body.query,
        variables: body.variables,
      });
      const reply = answer(operation, body.variables, String(url));
      if (reply === OFFLINE) throw new TypeError("fetch failed");
      return new Response(JSON.stringify(reply), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }),
  );
  return calls;
}
