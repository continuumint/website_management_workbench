# Website Management Workbench — Gateway Confirmation Checklist and Developer Runbook

**Status (December 11, 2026):** Foundation (W-00) and the read-path screens of W-01/W-03/W-04/W-05/W-06/W-07 are code-complete behind a pending session. Nothing here dispatches a live gateway request; the seven Phase-0 gateway confirmations from [ANALYSIS_AND_KICKOFF.md](./ANALYSIS_AND_KICKOFF.md) §4.5 still block the session, and W-02 ads screens are deferred because the Marketing surface is absent from the pinned engine contract snapshot (v0.7).

## 1. The seven §4.5 gateway confirmations

The confirmation ids below number kickoff §4.5's list. `src/types/gateway.ts` pins those that already have an interface shape in `GATEWAY_CONFIRMATION_IDS` (`GW-C2`, `GW-C3`, `GW-C5`); the others name no wire format because inventing one would fake the confirmation.

| id | Confirmation | What it unblocks | Interface it annotates (per source) | Current pending surface |
|---|---|---|---|---|
| GW-C1 | Sign-in/session operations (token mint/rotate/revoke, lifetime, behavior after user disable) | §4.1 cookie model decision, W-00.2 slice (sign-in/sign-out, middleware gate, sign-out scope clearing) | No `GatewayClient` method by design; `src/clients/gateway.ts` keeps sign-in/token out of the port. Annotated by `getSession`/`signIn`/`signOut`/`readSessionClaims` in `src/server/session.ts`, all of which return or raise `SessionPendingError`; no cookie is written | `/sign-in` renders a `blocked` availability panel with that reason; `src/middleware.ts` is a documented pass-through with the reference gate shape described in its header |
| GW-C2 | Claims and capability mapping for the plan §2 roles | Capability-derived gating on every screen, including the Marketing PII permission behind lead contact details | `GatewayClient.readPrincipalClaims` (`src/types/gateway.ts`, labelled `GW-C2`), consumed by `resolveTenantSiteScope` in `src/server/gateway-scope.ts` | `PendingGatewayClient.readPrincipalClaims` throws `GatewayPendingError`; `gateway-scope.ts` converts it to the `pending-gateway-confirmation` scope status |
| GW-C3 | Membership enumeration (principal's authorized Part-Id memberships, Part-Id claims) | Scope switcher, per-request tenant/site derivation, Part-Id forwarding to the gateway | `GatewayClient.listMemberships` (`src/types/gateway.ts`, labelled `GW-C3`) | Same as GW-C2: `PendingGatewayClient` throws; `no-scope` is a distinct status so an outside membership can never render as empty data |
| GW-C4 | Gateway CORS and cookie policy for the Next.js server calls and tenant switching | Cookie domain constraints and the confirmation that the browser never calls the gateway | No interface method; noted only in kickoff §4.5 item 4. Nothing in the code touches cookies (there is no session to constrain) | No surface: `src/server` and `src/clients` never fetch |
| GW-C5 | Error contract (stable machine codes, HTTP-200 GraphQL error bodies) | Mapping engine errors to the nine availability states — `TENANT_SCOPE_INVALID`/`FORBIDDEN` to permission denied, missing capability to blocked — instead of guessing | Payload-level error handling in `readEngineOperation` (`src/server/engine-read.ts`), which consumes the `EngineReadTransport` port (`src/types/engine-transport.ts`) and classifies `data.<field>.error` per GW-C5 | The transport seam is never wired in application code; feature screens exercise it only with fictional, labeled fixture transports in tests |
| GW-C6 | Gateway A2A route contract (task ownership model, SSE route) | W-00's planned relay guard shell and W-06's operator chat | No interface exists: there is no A2A module and no `src/app/api` route in the tree, so the A2A runtime is not delivered | Absent by omission; plan §6's relay rules remain spec-only |
| GW-C7 | Schema snapshot availability (consumes engine E-00) | Contract-derived typed documents and their fixture-checked validation | Delivered on the workbench side: `src/gql/engine-schema.graphql` (mirror of the engine snapshot, pinned at engine contract v0.7, engine commit `b88d40db9d994c6427bbbb03b6e9afcf86665cfa`, snapshot SHA-256 `b045740117bdbe8aba8fd296cb8bd4ef513dce539405876138c6b22313427fcc`), the validator in `src/gql/contract.ts`, and `tests/gql-contract.test.ts` | Closed at the contract layer; re-mirroring after each engine contract commit is still required, and the documents are never dispatched |

Resolving an id means answering it against the real gateway behavior, then replacing the pending surface it names. A confirmation is never declared resolved from the workbench side alone.

## 2. Developer runbook

Requirements: Node >= 20.9.0 (`package.json` engines), npm with the project's own lockfile.

Commands, run from `website_management_workbench/` on December 11, 2026:

| Command | Result | Exit code |
|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | strict pass | 0 |
| `npm run lint` (`eslint .`, layer import zones enforced) | pass | 0 |
| `npm run test` (`vitest run`) | 19 test files passed, 160 tests passed | 0 |
| `npm run build` (`next build`) | pass; 13 static prerendered routes plus middleware | 0 |

Local runs: `npm run dev` serves the app (Next.js) on localhost:3000; `npm run start` serves the `next build` output.

### Where the availability states are demonstrated

The `/states` route (`src/app/states/page.tsx`) renders all nine availability codes from `src/types/availability.ts` through the `AvailabilityState` kit component, each with its text label and an explaining detail. Every detail there is a fictional, labeled layout fixture (plan §10); it demonstrates the state vocabulary, not any real screen's data.

### Which routes render which honest states

| Route | Rendered state |
|---|---|
| `/sign-in` | `blocked` availability panel stating the pending session; deliberately no credentials form and no authenticated state |
| `/overview`, `/sites`, `/connections`, `/leads`, `/content`, `/release`, `/locales`, `/measurement`, `/performance`, `/social` | The `gateway-confirmation-pending` state via `GatewayPendingScreen` (`src/components/kit/availability-state.tsx`) carrying `getSession()`'s reason, plus the explicit notice that the screen dispatches no engine read while the session is pending |
| `/states` | All nine availability states, fictional labeled fixtures |
| `/ads` | Does not exist. W-02 is deferred; the Marketing surface is absent from the pinned contract snapshot |

Each operator page also renders its screen's prose description of what it will read through the owning service, so the intent stays legible while the data seam is sealed.

### No route dispatches a live request

- `src/server/session.ts` returns an explicit pending outcome; sign-in operations raise. No cookie is written and no token is decoded anywhere.
- `src/clients/gateway.ts` ships only `PendingGatewayClient`, which throws `GatewayPendingError` on every call; nothing else implements the port in application code.
- `src/server/engine-read.ts` classifies outcomes through the `EngineReadTransport` port but never constructs a transport; wiring one is a later phase.
- `src/middleware.ts` is a pass-through; it invents no session check.
- The GraphQL documents in `src/gql/documents.ts` are query-only and never dispatched; the mutation dispatch ban holds by contract test (`tests/gql-contract.test.ts`, `tests/gql-read-only.test.ts`).

### Explicitly not delivered

Live sign-in and sessions; live Marketing intake (no real authorized local receipt and no demonstrated PII permission denial in UAT); live social providers; the A2A relay runtime and operator chat; real model/gateway provider wiring anywhere in the workbench; and the W-02 ads screens. Fixtures inside tests are labeled fictional and never appear on a route as content.
