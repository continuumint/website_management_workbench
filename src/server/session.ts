import "server-only";

/**
 * L2 session (server-only) — DOCUMENTED BUT NOT IMPLEMENTED.
 *
 * Phase 0 must confirm the sign-in operation, the claim/capability mapping
 * and the membership enumeration from the gateway before a cookie model can
 * be finalized (docs/ANALYSIS_AND_KICKOFF.md §4.5 items 1-3; developer plan
 * §6). Until those answers land:
 *
 *  - `getSession` returns the explicit pending outcome. Nothing in the app
 *    may treat a pending outcome as signed in; there is no half-working
 *    authenticated state.
 *  - `signIn`, `signOut` and `readSessionClaims` raise SessionPendingError.
 *    No cookie is written, no token is decoded, no claim is trusted.
 *
 * Whatever shape lands, the gateway access token never reaches browser
 * JavaScript, serialized props, URLs, logs or local storage (plan §6).
 */

export const SESSION_COOKIE = "wb_session";

export const SESSION_PENDING_REASON =
  "Session design is pending Phase-0 gateway confirmation (kickoff §4.5 items 1-3): sign-in operation, claim and capability mapping, and membership enumeration are unconfirmed.";

export class SessionPendingError extends Error {
  constructor() {
    super(SESSION_PENDING_REASON);
    this.name = "SessionPendingError";
  }
}

export type PendingSession = {
  status: "pending-gateway-confirmation";
  reason: string;
};

export type SessionClaims = {
  subject: string | null;
  roles: ReadonlyArray<string>;
};

export function getSession(): PendingSession {
  return { status: "pending-gateway-confirmation", reason: SESSION_PENDING_REASON };
}

export async function signIn(): Promise<never> {
  throw new SessionPendingError();
}

export async function signOut(): Promise<never> {
  throw new SessionPendingError();
}

export function readSessionClaims(): never {
  throw new SessionPendingError();
}
