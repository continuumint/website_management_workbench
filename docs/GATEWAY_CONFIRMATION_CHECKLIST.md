# Website Management Workbench — Gateway Confirmation Checklist and Developer Runbook

**Status (December 23, 2026):** GW-C1–C5 are implemented for the Identity and Engine integration. GW-C7 covers the schema only. GW-C6 remains open for operator chat. None grants access to Marketing contact details. See the [integration log](../../website_management_identity_engine/docs/decisions.tsv) and [Workbench backlog](DEVELOPMENT_PLAN.md).

## 1. The seven §4.5 gateway confirmations

The confirmation ids below number kickoff §4.5's list. `src/types/gateway.ts` pins those that already have an interface shape in `GATEWAY_CONFIRMATION_IDS` (`GW-C2`, `GW-C3`, `GW-C5`); the others name no wire format because inventing one would fake the confirmation.

| id | Confirmation | What it unblocks | Interface it annotates (per source) | Current pending surface |
|---|---|---|---|---|
| GW-C1 | Sign-in/session operations (token mint/rotate/revoke, lifetime, behavior after user disable) | §4.1 cookie model decision, W-00.2 slice (sign-in/sign-out, middleware gate, sign-out scope clearing) | `src/server/identity.ts` calls the identity project's `login`, `loginWithMfa`, `refreshToken`, `logout`, `me` and `activeTenants`. `src/server/session.ts` seals the session cookie `wb_session` with AES-256-GCM (`WMS_SESSION_KEY`) and refreshes the token pair within 60 seconds of its expiry | Closed: `/sign-in` and `/sign-in/mfa` sign in, `/sign-out` ends the session at the identity project, and `src/middleware.ts` sends a console request without the `wb_session` cookie to `/sign-in` |
| GW-C2 | Claims and capability mapping for the plan §2 roles | Capability-derived gating on every screen, including the Marketing PII permission behind lead contact details | `GatewayClient.readPrincipalClaims` (`src/types/gateway.ts`, labelled `GW-C2`), consumed by `resolveTenantSiteScope` in `src/server/gateway-scope.ts`; implemented by `IdentityGatewayClient` (`src/server/identity-gateway.ts`) | Closed: the identity `me` query, sent with the session's access token and the selected tenant as `Part-Id`, answers `{ subject: <me.id>, capabilities: ["cap:" + <role code>, …] }`. A refused `me` answer raises `GatewayPendingError` (the `pending-gateway-confirmation` scope status); an identity route that does not answer raises an ordinary failure. `PendingGatewayClient` stays the test alternative |
| GW-C3 | Tenant and site membership | Scope selection and per-request `Part-Id` | `IdentityGatewayClient.listMemberships` in `src/server/identity-gateway.ts` | Closed: `activeTenants` supplies memberships and Engine `siteList` supplies sites for the selected tenant only. `resolveSessionScope` uses the first listed site. Distinguish no membership, no connected site and a failed read. |
| GW-C4 | Gateway CORS and cookie policy for the Next.js server calls and tenant switching | Cookie domain constraints and the confirmation that the browser never calls the gateway | `src/server/session.ts` sets the httpOnly cookies `wb_session` and `wb_mfa` from the server only; no browser code touches a cookie | `src/server/identity.ts`, `src/server/engine.ts` (createTenant) and `src/server/live-engine-transport.ts` fetch from the server only, and the browser never calls the identity or engine route |
| GW-C5 | Error contract (stable machine codes, HTTP-200 GraphQL error bodies) | Mapping engine errors to the nine availability states — `TENANT_SCOPE_INVALID`/`FORBIDDEN` to permission denied, missing capability to blocked — instead of guessing | Payload-level error handling in `readEngineOperation` (`src/server/engine-read.ts`), which consumes the `EngineReadTransport` port (`src/types/engine-transport.ts`) and classifies `data.<field>.error` per GW-C5; implemented by `LiveEngineReadTransport` (`src/server/live-engine-transport.ts`) | Closed at the transport: every read document is POSTed to `WMS_ENGINE_URL` with `Authorization: Bearer <session token>` and `Part-Id: <selected tenant>`. A payload-level `data.<field>.error { code message }` returns `{ payload: null, error: { code, message } }`; a top-level `errors` entry returns the code `graphql` with the engine's message; a field that answered `null` returns the null payload (`empty`); a refused HTTP status, a dropped connection or a body that is not a GraphQL answer throws an ordinary failure (`not-available`). The engine snapshot declares `error` on mutation payloads only (`CreateTenant` and the other mutation results); a read whose resolver raises answers a top-level `errors` entry. `readEngineOperation`'s classification is unchanged; the fixture transports stay in tests |
| GW-C6 | Gateway A2A route contract (task ownership model, SSE route) | W-00's planned relay guard shell and W-06's operator chat | No interface exists: there is no A2A module and no `src/app/api` route in the tree, so the A2A runtime is not delivered | Absent by omission; plan §6's relay rules remain spec-only |
| GW-C7 | Engine schema availability | Validate typed documents | `src/gql/engine-schema.graphql` mirrors v0.8 at `e0736e5`; `src/gql/contract.ts` and `tests/gql-contract.test.ts` validate documents | Closed at the contract layer. Refresh the mirror after every schema change and rerun contract tests. |

Resolving an id means answering it against the real gateway behavior, then replacing the pending surface it names. A confirmation is never declared resolved from the workbench side alone.

## 2. Developer runbook

Requirements: Node >= 20.9.0 (`package.json` engines), npm with the project's own lockfile.

Commands, run from `website_management_workbench/` on December 17, 2026:

| Command | Result | Exit code |
|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | strict pass | 0 |
| `npm run lint` (`eslint .`, layer import zones enforced) | pass | 0 |
| `npm run test` (`vitest run`) | 28 test files passed, 350 tests passed, 0 skipped while `WMS_ENGINE_URL`, `WMS_IDENTITY_URL`, `WMS_TEST_EMAIL` and `WMS_TEST_PASSWORD` name the running stack and an account with a tenant (the 31 live engine document tests then run through `LiveEngineReadTransport`); without them the same 31 skip, naming the missing configuration | 0 |
| `npm run build` (`next build`) | pass; 15 routes rendered on demand (the session makes every route dynamic) plus middleware | 0 |

Local runs: `npm run dev` serves the app (Next.js) on localhost:3000; `npm run start` serves the `next build` output.

### Where the availability states are demonstrated

The `/states` route (`src/app/states/page.tsx`) renders all nine availability codes from `src/types/availability.ts` through the `AvailabilityState` kit component, each with its text label and an explaining detail. Every detail there is a fictional, labeled layout fixture (plan §10); it demonstrates the state vocabulary, not any real screen's data.

### Which routes render which honest states

| Route | Rendered state |
|---|---|
| `/sign-in` | While `WMS_IDENTITY_URL` and `WMS_ENGINE_URL` are unset: the `blocked` availability panel naming the missing configuration, and no request is sent. Otherwise an empty email and password form; a refused sign-in shows one message, "Email or password was not accepted." |
| `/sign-in/mfa` | The code field and the account's one-time code factors, only while the first step asked for a code; otherwise back to `/sign-in` |
| `/scope` | The account's tenants from `activeTenants`, each with an Open button; an empty state when the account has no tenant, and a not-available or failed notice when the identity service does not answer |
| `/sites`, `/leads`, `/connections` | Live engine reads: `not-connected` while the selected tenant's membership records no site; otherwise the site record with its readiness, the lead inbox, or the Marketing mappings, each in the availability state the engine answer classifies to (`blocked` for an open gate, `not-available`, `permission-denied`, `failed`, `empty`). While sign-in is not configured or no tenant is chosen, the `blocked` notice names that cause and no read is sent |
| `/overview` | Selected tenant and switch link; health projection still pending. |
| `/admin/tenants`, `/admin/accounts`, `/admin/members`, `/admin/platform-admins` | Administration screens with server-side role checks. |
| `/content` | Engine documents and decision queue. A signed-in person can approve or reject a pending request. |
| `/release`, `/locales`, `/measurement`, `/performance`, `/social` | Scoped Engine reads. A record is not proof of provider execution. |
| `/states` | All nine availability states, fictional labeled fixtures |
| `/ads` | Does not exist. W-02 is deferred; the Marketing surface is absent from the pinned contract snapshot |

### What dispatches live requests

- `src/server/identity.ts` calls `WMS_IDENTITY_URL` for sign-in, the one-time code step, a token refresh, sign-out and the tenant list. The tokens stay inside the sealed httpOnly cookie `wb_session`; they never reach a page, a prop, a URL or a log.
- `src/server/identity-gateway.ts` is the live `GatewayClient`: `IdentityGatewayClient` reads `me` and `activeTenants` through `src/server/identity.ts` with the session's token and the selected tenant, and `signedInGatewayClient()` builds it from the sealed session. `src/clients/gateway.ts` keeps `PendingGatewayClient` as the test alternative; no route uses it.
- `src/server/live-engine-transport.ts` is the live `EngineReadTransport`: `LiveEngineReadTransport` fetches `WMS_ENGINE_URL` for every read document with the bearer token and `Part-Id`, and `signedInEngineReadTransport()` builds it from the session, or names the reason none exists (no session, no selected tenant, no configured engine route). `src/server/engine-read.ts` classifies what it returns and still constructs nothing itself. `/sites`, `/leads` and `/connections` compose session, transport, scope and feature read through `engineReadScreen` (`src/app/(operator)/engine-read-screen.tsx`).
- `src/middleware.ts` checks only that the `wb_session` cookie exists; a console page request without it goes to `/sign-in` with a same-origin return path, and a non-page request gets 401. It never opens the cookie.
- Engine reads stay separate from writes. `src/server/content-decision.ts` sends `recordContentDecision` with the request, subject hash and revision, never an actor supplied by the browser. On an uncertain response, it reads back the request before reporting the outcome. See `tests/content-decision.test.ts` and `tests/admin-actions.test.ts`.

### Explicitly not delivered

The Workbench does not yet provide a Marketing-authorized contact inbox, assistant activation, operator chat, live social publication or Ads. The separate visitor widget and relay require their own pilot evidence.
