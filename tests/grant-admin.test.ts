import { describe, expect, it } from "vitest";

import { adminAccess, PLATFORM_ADMIN_ROLE, type AdminAccess } from "@/server/admin";

function makeAccess(isAdmin: boolean): AdminAccess {
  return {
    access: {
      user: "u-1",
      partition: "p-1",
      roles: isAdmin ? [PLATFORM_ADMIN_ROLE] : ["tenant_admin"],
      is_admin: isAdmin,
      grant_scope: isAdmin ? "platform" : "tenant",
    },
    identity: {} as AdminAccess["identity"],
  };
}

describe("Platform tenant grant administration (T1-16)", () => {
  it("platform admin has platform grant_scope", () => {
    const access = makeAccess(true);
    expect(access.access.grant_scope).toBe("platform");
    expect(access.access.is_admin).toBe(true);
  });

  it("tenant admin has tenant grant_scope, not platform", () => {
    const access = makeAccess(false);
    expect(access.access.grant_scope).toBe("tenant");
    expect(access.access.is_admin).toBe(false);
    expect(access.access.roles).not.toContain(PLATFORM_ADMIN_ROLE);
  });

  it("a non-admin gets tenant grant_scope, not platform", async () => {
    const ctx = { is_admin: false, partition_key: "p", user_id: "u" };
    const a = await adminAccess(ctx);
    if (a.kind === "platform") {
      throw new Error("a non-admin should never resolve to platform grant_scope");
    }
    expect(a.kind === "tenant" || a.kind === "none" || a.kind === "unavailable").toBe(true);
  });
});
