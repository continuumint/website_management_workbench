import { describe, expect, it } from "vitest";

import { resumablePath, sanitizeReturnTo } from "@/lib/return-to";

describe("sanitizeReturnTo", () => {
  it("accepts same-origin paths with query and fragment", () => {
    expect(sanitizeReturnTo("/leads/abc?id=1#evidence")).toBe("/leads/abc?id=1#evidence");
  });

  it("rejects absolute, scheme and protocol-relative targets", () => {
    expect(sanitizeReturnTo("https://evil.example/steal")).toBeNull();
    expect(sanitizeReturnTo("javascript:alert(1)")).toBeNull();
    expect(sanitizeReturnTo("//evil.example")).toBeNull();
    expect(sanitizeReturnTo("///evil.example")).toBeNull();
  });

  it("rejects backslash and control-character tricks", () => {
    expect(sanitizeReturnTo("/\\evil.example")).toBeNull();
    expect(sanitizeReturnTo("/sign-out\u0000")).toBeNull();
    expect(sanitizeReturnTo("/leads\r\nSet-Cookie: x")).toBeNull();
  });

  it("rejects non-strings, empties and oversized values", () => {
    expect(sanitizeReturnTo(null)).toBeNull();
    expect(sanitizeReturnTo(["/leads"] as unknown as FormDataEntryValue)).toBeNull();
    expect(sanitizeReturnTo("   ")).toBeNull();
    expect(sanitizeReturnTo(`/${"a".repeat(2048)}`)).toBeNull();
  });
});

describe("resumablePath", () => {
  it("accepts the same-origin paths a completed sign-in may resume", () => {
    expect(resumablePath("/leads/abc?id=1#evidence")).toBe("/leads/abc?id=1#evidence");
    expect(resumablePath("/scope")).toBe("/scope");
  });

  it("applies the same-origin limit", () => {
    expect(resumablePath("https://evil.example")).toBeNull();
    expect(resumablePath("//evil.example")).toBeNull();
    expect(resumablePath("/\\evil.example")).toBeNull();
    expect(resumablePath(null)).toBeNull();
  });

  it("drops the sign-in and sign-out routes, in any form", () => {
    expect(resumablePath("/sign-in")).toBeNull();
    expect(resumablePath("/sign-in?returnTo=%2Fleads")).toBeNull();
    expect(resumablePath("/sign-in/mfa")).toBeNull();
    expect(resumablePath("/sign-out")).toBeNull();
    expect(resumablePath("/sign-inish")).toBe("/sign-inish");
  });
});
