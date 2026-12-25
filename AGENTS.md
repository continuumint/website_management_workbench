# AGENTS.md — `website_management_workbench`
> Shared baseline: see [CODING_STANDARDS.md](CODING_STANDARDS.md). The two `nextjs-*-rules` blocks below are emitted by the installed Next.js CLI; keep them in committed form so `next dev` does not flag the file as drifted.

Guidance for AI coding agents and developers. The [development plan](docs/DEVELOPMENT_PLAN.md) is authoritative for scope, phase status, and verification. The [gateway confirmation checklist](docs/GATEWAY_CONFIRMATION_CHECKLIST.md) is authoritative for the seven §4.5 gateway confirmations (5 of 7 are closed as of 2026-12-17 via the identity engine and the live engine read transport). The [analysis and kickoff](docs/ANALYSIS_AND_KICKOFF.md) is authoritative for the screen inventory and the security decisions in §4. Architecture v5 lives in [`project_drafts/multi_tenant_website_management/multi-tenant-website-management-architecture.md`](../project_drafts/multi_tenant_website_management/multi-tenant-website-management-architecture.md). Companion packages are the [Engine](../website_management_engine/docs/DEVELOPMENT_PLAN.md), the [Agent](../website_management_agent_system/docs/DEVELOPMENT_PLAN.md), and the [Identity engine](../website_management_identity_engine/docs/DEVELOPMENT_PLAN.md).

## What this repo is

A stateless Next.js (App Router, React Server Components, strict TypeScript) console. It renders reads and decisions that the Website Engine and Marketing Engine authorize and persist. **The workbench has no database and no independent workflow authority.** W-00 (foundation) and the read-path screens of W-01/W-03/W-04/W-05/W-06/W-07 are code-complete behind a live session as of 2026-12-17; W-02 (Ads) is deferred because the Marketing surface is absent from the pinned engine contract.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Setup

```bash
npm install
npm run dev        # localhost:3000
npm run build      # production build
npm run start      # serve the build
```

Node >= 20.9.0 (`package.json` engines). Use the project's own lockfile; do not copy another project's credentials or `node_modules`.

## Testing

```bash
npm run typecheck      # tsc --noEmit; strict
npm run lint           # eslint .; layer import zones enforced
npm run test           # vitest run
npm run build          # next build
```

Results recorded 2026-12-17: typecheck pass (0), lint pass (0), vitest 28 files / 350 tests passed / 0 skipped (0) **with** `WMS_ENGINE_URL`, `WMS_IDENTITY_URL`, `WMS_TEST_EMAIL`, `WMS_TEST_PASSWORD` set; 31 live engine document tests run through `LiveEngineReadTransport` and otherwise skip with the missing configuration named. Production build: 15 routes rendered on demand (the session makes every route dynamic) plus middleware.

The wave-16 acceptance suites pinned the recent state changes:
- `tests/gateway-session.test.ts` — exercises `validateSession(token)` with mocked fetch and `WMS_GATEWAY_URL` on/off; covers each tagged `SessionFailureKind` (missing / expired / unscoped / csrf-failed / transport-down) and the happy path.
- `tests/features/leads-detail-read.test.tsx` — exercises `readLeadHandoffDetail`: pending transport renders the existing pending state; content transport renders recorded receipt fields verbatim; receipt payload containing email / phone / text is redacted to `[redacted: E-PII-01]`.

## Layout

```text
website_management_workbench/
  middleware.ts                     # console gate; sends unauthenticated requests to /sign-in
  src/
    lib/         (L1)               # foundation (no imports from higher layers)
    types/       (L1)               # engine / gateway / availability / engine-transport ports
    gql/         (L1)               # schema mirror, contract validator
    styles/      (L1)
    server/      (L2)               # session, identity-gateway, live-engine-transport, a2a (later)
    clients/     (L2)
    components/
      ui/        (L3)
      kit/       (L3)               # availability-state, state-pill
    features/<area>/ (L4)           # sites, assistant, connections, leads, ...
    app/         (L5)               # (auth)/sign-in, (console)/{overview,sites,assistant,leads,connections}, /states
  tests/                           # vitest, plus contract.test.ts and acceptance suites
  docs/                             # DEVELOPMENT_PLAN.md, GATEWAY_CONFIRMATION_CHECKLIST.md, ANALYSIS_AND_KICKOFF.md
  eslint.config.mjs                 # layer import zones
```

L1 has no imports from higher layers. L2 imports L1. L3 imports L1. L4 imports L1–L3. L5 imports L1–L4. The lint zones in `eslint.config.mjs` enforce this — re-zoning is a redesign.

## Non-negotiable invariants

1. **Server-only secrets.** `wb_session` and `wb_mfa` cookies are sealed with AES-256-GCM (`WMS_SESSION_KEY`) and set from the server only — no browser code touches a cookie, no client component reads or writes one. The browser never calls the identity or engine route; all fetches happen from `src/server/`.
2. **Layer boundaries.** Imports flow strictly downward (L5 → L4 → … → L1). Lint zones fail CI on a violation. Mark any module requiring secrets as server-only.
3. **Pending surface pattern.** `PendingGatewayClient` throws `GatewayPendingError` until the confirmation it names is resolved. A confirmation is never declared resolved from the workbench side alone — each id is answered against real gateway behaviour, then the pending surface it names is replaced. The five closed confirmations (GW-C1, GW-C2, GW-C3, GW-C4, GW-C5) carry their implementations in `src/server/identity-gateway.ts` and `src/server/live-engine-transport.ts`.
4. **PII redaction.** Any receipt payload containing email / phone / text is rendered as `[redacted: E-PII-01]`. This is not optional and is not configurable. `readLeadHandoffDetail` enforces it.
5. **Decisions are person-bound.** No form accepts `approved_by` or an alternative actor. Chat provides drafts and navigation; all human decisions use explicit review screens. A website approval never substitutes for a Marketing Engine ad decision.
6. **Typed GraphQL documents only.** Generate documents from validated contracts; do not let client components invent privileged request bodies. `src/gql/engine-schema.graphql` mirrors the engine snapshot pinned at engine commit `b88d40db9d994c6427bbbb03b6e9afcf86665cfa` (SHA-256 `b045740117bdbe8aba8fd296cb8bd4ef513dce539405876138c6b22313427fcc`); `src/gql/contract.ts` validates every document; re-mirror after every engine contract commit.
7. **No CRM controls by contract.** The workbench never sends leads to a CRM. Ad drafting, ad approval, and CRM forwarding all live in the Marketing Engine. The workbench's `features/leads` reads Website Engine handoff metadata; contact fields always render `null` with permission denied — that placeholder is an intentional boundary until Marketing's authorized inbox ships.
8. **Nine-state availability kit.** Every error path renders one of the nine availability states from `src/types/availability.ts` through the `AvailabilityState` kit component. Each detail is a labelled fixture (plan §10); the vocabulary is demonstrated, not real screen data. No raw error bubbles to the UI.
9. **Scope never leaks.** `resolveTenantSiteScope` (in `src/server/gateway-scope.ts`) and `resolveSessionScope` read the membership from the live identity gateway. `no-scope` is a distinct status so an outside membership can never render as empty data. The `Part-Id` header is set per request from the resolved scope, not from a client-supplied value.
10. **Test alternatives.** `PendingGatewayClient` and the fixture transports stay in tests. Production code uses `signedInGatewayClient()` and `signedInEngineReadTransport()` from the session.

## Implementation rules

**Authentication.**
- Sign-in lives at `/sign-in` (email + password) and `/sign-in/mfa` (one-time code). Refusal renders one message, "Email or password was not accepted." Sign-out clears the cookie server-side and ends the session at the identity project.
- The middleware sends any console request without `wb_session` to `/sign-in`. The session seam is the only place that knows whether a request is authenticated; routes never check auth themselves.

**Reads.**
- Every read document is POSTed to `WMS_ENGINE_URL` with `Authorization: Bearer <session token>` and `Part-Id: <selected tenant>` via `LiveEngineReadTransport`. A payload-level `data.<field>.error { code message }` returns `{ payload: null, error: { code, message } }`; a top-level `errors` entry returns the code `graphql` with the engine's message; a field that answered `null` returns the null payload (`empty`); a refused HTTP status, a dropped connection, or a non-GraphQL body throws an ordinary failure (`not-available`).
- The `readEngineOperation` classifier is unchanged when transports are swapped; the fixture transports stay in tests.

**Routes.**
- `/sites`, `/leads`, `/connections` read live as of 2026-12-17. `/overview`, `/assistant`, `/states` follow the same transport. Phase-2+ folders (`ads`, `content`, `translations`, `approvals`, `releases`, `performance`, `social`, `monitoring`, `agent`, `schedules`) stay out of the tree until their packages.
- Each render resolves the session's selected tenant through `resolveSessionScope()` (which takes the first site the membership read records), then runs its feature read through `signedInEngineReadTransport()`. The membership read still records `siteUuids: []` until the engine's sites contract lands in W-01; a signed-in operator sees `not-connected` naming the tenant until then.

**Screens not delivered.**
- W-02 Ads — deferred; Marketing surface absent from the pinned engine contract.
- W-06 A2A runtime — no interface exists; absent by omission. The plan §6 relay rules remain spec-only until GW-C6.

## Working conventions

- Follow `CODING_STANDARDS.md` for lint, format and CI; this file does not duplicate those rules.
- Stage files by name; never `git add -A`.
- After every engine contract commit, copy `website_management_engine/schema_snapshot.graphql` to `website_management_workbench/src/gql/engine-schema.graphql` and rerun `npm run test`. The drift test (`tests/gql-contract.test.ts`) must stay green.
- When you close a gateway confirmation, replace the pending surface it names with a real implementation in `src/server/` and update `GATEWAY_CONFIRMATION_CHECKLIST.md`. A confirmation is never declared resolved from the workbench side alone.
- Use `AvailabilityState` for every error path. No bespoke error UI.
