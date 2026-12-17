import { vi } from "vitest";

/**
 * Mocks `next/headers` and `next/navigation` for tests of server modules.
 * Import this module before anything that imports `next/headers`.
 */
const state = vi.hoisted(() => {
  const jar = new Map<string, string>();
  const requestHeaders = new Map<string, string>();
  const writes: Array<{ name: string; value: string; options: Record<string, unknown> }> = [];
  class Redirect extends Error {
    constructor(readonly url: string) {
      super(`redirect ${url}`);
      this.name = "Redirect";
    }
  }
  return { jar, requestHeaders, writes, Redirect };
});

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = state.jar.get(name);
      return value === undefined ? undefined : { name, value };
    },
    set: (name: string, value: string, options: Record<string, unknown> = {}) => {
      state.writes.push({ name, value, options });
      if (value === "") state.jar.delete(name);
      else state.jar.set(name, value);
    },
  }),
  headers: async () => ({
    get: (name: string) => state.requestHeaders.get(name.toLowerCase()) ?? null,
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string | URL) => {
    throw new state.Redirect(String(url));
  },
}));

export const cookieJar = {
  clear: (): void => {
    state.jar.clear();
    state.writes.length = 0;
  },
  get: (name: string): string | undefined => state.jar.get(name),
  set: (name: string, value: string): void => {
    state.jar.set(name, value);
  },
};

/** The most recent write of one cookie, with the attributes it was given. */
export function lastCookieWrite(name: string): { value: string; options: Record<string, unknown> } | null {
  const write = state.writes.findLast((entry) => entry.name === name);
  return write === undefined ? null : { value: write.value, options: write.options };
}

export const requestHeaders = {
  clear: (): void => {
    state.requestHeaders.clear();
  },
  set: (name: string, value: string): void => {
    state.requestHeaders.set(name, value);
  },
};

/** The redirect target an error carries, or null when the error is not a redirect. */
export function redirectTarget(error: unknown): string | null {
  return error instanceof state.Redirect ? error.url : null;
}
