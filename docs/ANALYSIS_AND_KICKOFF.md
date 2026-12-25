# Workbench: analysis and kickoff, phases 0 and 1

> **Dated record, December 10, 2026.** This analysis planned the foundation and the first lead screens, before any code existed. Its open questions, proposed file names and package statuses are those of that date. Sign-in, scope, live reads and most of the confirmations in section 4.5 have since been delivered. For current facts, read the [development plan](DEVELOPMENT_PLAN.md) and [gateway checklist](GATEWAY_CONFIRMATION_CHECKLIST.md).

**In short:** the analysis kept tokens on the server, limited the first work to W-00 and W-01, and listed seven questions the gateway had to answer. The checklist tracks those as GW-C1 to GW-C7.

**Based on** the plan of that date, architecture v5 and the Engine and Agent plans. The reference code, `abacusipllc/supplier_rating_workbench`, is outside this repository and was only read.

The workbench is a stateless RSC console. It renders reads and decisions that the Website Engine and Marketing Engine authorize and persist. Everything in this document therefore decomposes into (a) a thin foundation with hard server boundaries, (b) read features against versioned gateway contracts, and (c) an honest status system for what the owning services do or do not yet deliver.

## 1. What was read

- `website_management_workbench/docs/DEVELOPMENT_PLAN.md` (full).
- `website_management_engine/docs/DEVELOPMENT_PLAN.md`, `website_management_agent_system/docs/DEVELOPMENT_PLAN.md` (full; contract sections cross-checked).
- Architecture plan v5: §3.5–§8 (trust boundaries, tenancy, phases, risks), §13–§14 (gateway and security contracts), §21 (lead-first assistant), §22.1 (provider readiness).
- `supplier_rating_workbench`: `eslint.config.mjs`, `src/lib/session.ts`, `src/lib/jwt.ts`, `src/middleware.ts`, `src/app/actions/auth.ts`, `src/lib/engine/{document,documents,read,engine-fetch}.ts`, `src/lib/a2a/{guard,tasks,a2a}.ts`, `src/app/api/a2a/transcript/route.ts`, `src/app/api/intake/route.ts`, `src/lib/return-to.ts`, `src/components/kit/state-pill.tsx`, `tsconfig.json`, `package.json`, `.env.example`, `docs/DEVELOPMENT_PLAN.md` §4–§7.

## 2. Package cross-check (plan §11 vs. architecture v5 §6)

| Package | System phase | Reference counterpart | Status of counterpart |
|---|---|---|---|
| W-00 Foundation | 0–1 | supplier W-0 (scaffold + sign-in) | Delivered in reference; patterns reusable, supplier env/claims not |
| W-01 Lead pilot | 1 | no direct counterpart (supplier has no visitor intake) | New surface; inbox/read-model patterns only |
| W-02 Ads | 2 | supplier has none | Deferred, §9 |
| W-03 Content/review | 3 | supplier decisions screens | Deferred, §9 |
| W-04 Releases | 4 | none | Deferred, §9 |
| W-05 Locales/cutover | 5–6 | none | Deferred, §9 |
| W-06 Performance/ops | 7 | supplier monitoring/agent/schedules reads | Deferred, §9 |
| W-07 Social | 8 | none | Deferred, §9 |

W-02–W-07 are designed later because every one of them renders a domain (campaigns, versions, manifests, metrics, social receipts) whose engine contract, schema snapshot, and owning-service gates are Phase 2+ deliverables (architecture §6 entry dependencies). Building screens ahead of those contracts would produce the "working fixture equals certification" failure the plan explicitly forbids, and each deferred package has its own §11 done-when evidence that cannot be executed in Phase 0–1.

## 3. Screen inventory to layout mapping (W-00/W-01 only)

The plan's layer table (§3) is the contract: L1 `src/lib|types|gql|styles`, L2 `src/server|clients`, L3 `src/components/*`, L4 `src/features/<area>`, L5 `src/app`. One factual discrepancy to settle at kickoff: the reference **plan** names `src/server` and `src/clients`, but the reference **implementation** keeps its L2 modules under `src/lib/` (`session.ts`, `engine/`, `a2a/`) and has no `src/gql`/`src/types` yet. The reference's `eslint.config.mjs` zones already declare `./src/server/**` as an import source for the L1 zone even though the directory does not exist. Decision for kickoff: keep the plan's folder names and move the reference's L2 code into them (`server/session.ts`, `server/gateway-fetch.ts`, `server/a2a/`), so the doc and the lint zones agree from day one. This is a rename against a known-good pattern, not a redesign.

| Screen (plan §4) | Phase | Route (L5) | Feature folder (L4) | Notes |
|---|---|---|---|---|
| Sign-in / scope | 0–1 | `app/(auth)/sign-in`, `middleware.ts`, scope switcher in console layout | none — auth actions and session live at L2 (`server/session.ts`, `app/actions/auth.ts` following `src/app/actions/auth.ts` in reference); a separate L4 feature is unjustified until scope switching grows domain components | Scope switcher reads gateway memberships; see §4.3 |
| Overview | 1 onward | `app/(console)/page.tsx` | none in Phase 0–1 — compose projections from `sites`, `assistant`, `leads`, `connections`; promote to its own feature only when a second aggregate view appears | Avoids an empty folder that invites unrelated widgets |
| Sites / Assistant | 1 | `app/(console)/sites`, `app/(console)/assistant` | `features/sites` (site list/detail reads), `features/assistant` (setup screen: active config version, approved knowledge, locales, disclosure, contact purpose, fields, retention, budgets, evaluation, fallback route, gate states with owner) | Setup screen is W-01's most contract-dependent screen; block render behind `features/assistant/gates.tsx` until engine readiness fields exist |
| Leads | 1 | `app/(console)/leads`, `app/(console)/leads/[leadId]` | `features/leads` (inbox list, detail, health) | Two read paths, §5 |
| Connections | 1 onward | `app/(console)/connections` | `features/connections` (tenant/site→Marketing mappings, missing capabilities, last verification) | Readiness evidence rows, not green dots |

Phases 2–8 folders (`ads`, `content`, `translations`, `approvals`, `releases`, `performance`, `social`, `monitoring`, `agent`, `schedules`) stay out of the tree until their packages: empty placeholders rot into misleading "connected" affordances.

## 4. Session, authentication, security, tenant scope

### 4.1 Cookie/token options

Two options, as the plan §6 frames them.

**Opaque server-held session.** The httpOnly cookie carries a random session id; the gateway access token lives in a server-side store (or is re-fetched server-side per session). Best properties for this system: revocation and rotation without token renewal in the browser, small cookie, no claims baked into a bearer. Requirement: the gateway must offer token mint/revoke/introspect or an IdP authorization-code flow with a server-side token endpoint. This is the plan's preferred option.

**Encrypted token cookie (the reference's pattern).** The reference stores the gateway access token itself in the httpOnly cookie (`src/lib/session.ts#169E`: `signIn(token)` sets `httpOnly`, `sameSite: "lax"`, `secure` in production, 8-hour maxAge); no server session store exists, and the workbench holds no database. The browser holds an httpOnly cookie the JavaScript cannot read, so token isolation is preserved, but revocation, rotation, and post-expiry invalidation then depend entirely on the gateway token's own lifetime. The reference acknowledges this: its plan §6 lists the encrypted cookie *or* a server session store, its `.env.example` reserves an unused session secret, its session-claims reader deliberately decodes without verifying and routes authorization to the engine, and `src/middleware.ts` treats an expired token as "no session". For the website workbench, adopt this pattern only if the Phase 0 gateway review confirms short token lifetimes, refresh rotation, and a revocation mechanism exist; do not copy it `unchanged` otherwise, exactly as plan §6 requires.

**Sign-in mechanism.** The reference posts form-encoded credentials to the gateway `POST /auth/token` server-side (`src/app/actions/auth.ts`), with an IdP (Cognito + PKCE) planned for production. Whether the website gateway supports the same route for `website_management_*` endpoints is unconfirmed. This blocks the sign-in slice: the exact Phase 0 confirmations are in §4.5.

### 4.2 Origin/CSRF

Three mechanisms exist in the reference and none covers everything, so the kickoff must place each one deliberately:

1. Next.js Server Actions have built-in origin verification; the reference uses them for sign-in/out and all form writes (`src/app/actions/*.ts`), so those need no bespoke check.
2. Route handlers need the explicit check. The reference does it per route: `src/app/api/intake/route.ts` line 14 compares `request.headers.get("origin")` with `request.url` origin; `src/lib/a2a/guard.ts#0` centralizes the same check (plus chat-enabled gate and session lookup) for `write` requests.
3. `SameSite=Lax` on the session cookie plus `cache: "no-store"` and `Cache-Control: no-store` on responses carrying authenticated data (`readEngine` never caches; the transcript route sets `no-store` explicitly) close the third leg.

Kickoff rule: every Phase 0–1 route handler imports one L2 guard (a `website`-flavored `guardA2a`) that enforces session + origin-on-write + no-store headers. Per-route copy-paste of the origin check is banned the way the reference bans unguarded writes.

### 4.3 Tenant scope derivation

The architecture (§4) says tenant = authorized gateway Part-Id, and "treat the header as a requested tenant selection, never proof of membership", while the engine derives partitions from verified gateway context. The reference cannot inform this: `src/lib/engine/engine-fetch.ts` sends a **static** `Part-Id` from `SRE_PART_ID` (default `default`) — a single-tenant shortcut that must not carry over. For the website workbench:

- The authorized tenant/site set for the signed-in user comes from a gateway membership read, made once per request or cached behind a user- and scope-keyed entry that sign-out and expiry clear (plan §6).
- The switcher only ever sets a site the membership read returned; selecting a partition by browser-side state re-reads it server-side before any forwarded call carries it.
- Every forwarded call (both engine wrappers) sends the chosen Part-Id with the user's own Bearer token; the gateway re-validates membership. A forged or stale selection fails as a plain 403/`TENANT_SCOPE_INVALID`, rendered as the permission-denied state, never as empty data.
- Authenticated and PII data always fetch with `cache: "no-store"`; cross-user lead results never enter a shared RSC cache (plan §6; reference `engine-fetch.ts` already does this for supplier ledger data).

### 4.4 A2A relay ownership

The operator chat relay exists in W-06, but the ownership pattern is W-00 infrastructure and it is cheap to specify now. The reference's checks (`src/lib/a2a/guard.ts`, `src/lib/a2a/tasks.ts`, `src/app/api/a2a/transcript/route.ts`):

- Chat disabled → 503 honest state; session missing → 401; writes → origin check.
- Task reads are filtered by session/actor ownership in `readVisibleTasks(session, ...)` before content is read, and the transcript route re-selects from the filtered set, so an unowned `taskId` returns 404 rather than content. Ownership is enforced per request with the user's own token; hashed task ids are a supplement, never the check.
- Streaming (SSE) revalidates the same ownership on reconnect; cancellation carries the same check.

Plan §6 adds what the reference does not have: never relay arbitrary user-selected URLs or credentials, and keep operator A2A separate from the public visitor relay's authority. The W-01 scope decision: build only the guard and route shell shape in W-00; the operator chat surfaces belong to W-06, not W-01.

### 4.5 What Phase 0 must confirm from the gateway before anything is built

Each item blocks a named slice; none may be replaced by an assumption from the supplier project:

1. **Sign-in/session operations.** Does the gateway expose `POST /auth/token` (or an IdP authorization-code flow) for the website endpoints? Token lifetime, refresh-token grant and rotation, revocation/introspection, and behavior after password change or user disable — this decides §4.1's cookie model. Unset = session design owner cannot finalize (§7).
2. **Claims and capabilities.** Which claims carry actor identity and capability mapping for the plan §2 roles, and whether capability decisions come from gateway claims or only from engine authorization errors. The reference reads `roles` (or a singular legacy `role`) from the token without verification (`src/lib/session.ts#56`); the website role set (lead operator, editor, reviewer/publisher, ad operator/approver, social reviewer, viewer) has no gateway mapping on record.
3. **Membership enumeration.** The operation that lists a principal's authorized endpoint/Part-Id memberships (for the scope switcher) and whether the JWT carries a Part-Id claim at all. The reference's static `SRE_PART_ID` proves nothing for multi-tenant.
4. **CORS and cookie policy.** Gateway CORS expectations for calls from the Next server (reference: browser never calls the gateway, so CORS needs no browser origin), and any constraint on cookie domains for tenant switching.
5. **Error contract.** Stable machine codes (`FORBIDDEN`, `TENANT_SCOPE_INVALID`, …) and whether errors arrive with HTTP 200 GraphQL bodies, so the client layer can map them to the nine availability states (plan §4.2 list) instead of guessing.
6. **A2A route contract.** The gateway A2A endpoint, task-ownership model (tenant + user), and SSE route — needed before W-00 ships the relay guard shell.
7. **Schema snapshot availability** (consumes E-00): the engine's schema revision and request/response fixtures this workbench may generate against.

These seven map one-to-one to the gateway roles / session design owners in §7 and to the E-00 contract package in the engine plan.

## 5. Lead inbox: two read paths

The leads screen renders two distinct data sources. Conflating them is the main design error to prevent:

| Path | Owner | Contains | Workbench authorization |
|---|---|---|---|
| Lead content (PII) | Marketing Engine (gateway-mediated) | contact fields, transcript or message content, consent metadata, operational state | Marketing Engine checks the signed-in user's PII permission per user, "open contact details only for permitted users" (plan §5.2); export additionally gated and explicitly not needed for the pilot |
| Handoff coordination metadata | Website Engine (via gateway) | submission key, confirmed-payload HMAC, consent/policy version, remote receipt reference, recovery state (engine plan §4.1) | Website Engine authorization; contains no contact PII by design (engine E-PII-01) |

Consequences:

- The inbox **list** shows site/source, submission time, local receipt, consent/purpose version, receipt state. If the operator lacks the Marketing PII permission, rows render from handoff metadata only and detail views show the honest permission-denied state — not an empty inbox implying no leads exist (empty only after a successful authorized read, plan §4.2).
- Correlation between the two paths runs only through the authorized `MarketingConnection` mapping (plan §9); the workbench builds no composite key on lead identity across services and never queries the public receipt endpoint for inbox search (architecture §13.3: a receipt lookup returns only the current session's submission state).
- **No CRM controls** appear anywhere: "received" means durably collected, unqualified, uncontacted, unforwarded (plan §5.2). The enablement gate (plan §5.1) blocks pilot activation until Marketing Engine certifies durable local-only intake, unique tenant-scoped idempotency/receipt lookup with atomic lead+receipt commit, restricted inbox/export, and CRM replay exclusion for `source=website_chat` — with a green connection indicator explicitly not accepted as proof. The setup screen renders these as named gates with the gap and the owning service (block state), matching the engine plan's local-only contract list (§6).
- W-01 acceptance therefore includes a **real authorized local receipt** visible in a UAT environment plus a verified permission denial. Fixture-only screens certify the layout of states, not the pilot; cross-service acceptance is recorded separately (plan §12).

### Availability states

Nine states from plan §4.2 — not connected, not available, loading, empty, stale, permission denied, failed, blocked, pending reconciliation — become L3 kit primitives in W-00 (a state pill/pair in the spirit of the reference's `state-pill.tsx`, text always carried so color is never the sole signal). Mapping rules per screen:

- Transport/`EngineUnavailable` → not available (never zeros, reference invariant I-8 preserved).
- Engine `TENANT_SCOPE_INVALID`/`FORBIDDEN` → permission denied; missing Marketing capability → blocked (with named gate); marketing connection lacking readiness → not connected.
- Unknown mutation outcome → pending reconciliation; never a retry button that fires while the previous outcome is unresolved (plan §7).

## 6. Reference reuse: what carries over, what does not

Concrete patterns verified in `supplier_rating_workbench`, with the carrying-over call:

**Carries over (structure and behavior):**

- Layer-boundary lint. `eslint.config.mjs#BCD3` uses `import/no-restricted-paths` zones: L1 `src/lib` imports nothing from app/features/server/components; L3 `src/components` imports nothing from app/features. Bring the rule forward, extended to forbid `features/*` cross-imports (the reference plan §4.1 states it; the reference config only enforces two zones — add the missing zones at kickoff rather than inheriting the gap) and add the plan's L2 paths.
- Server-only session boundary. `src/lib/session.ts#169E`: `import "server-only"`, httpOnly cookie, `secure` in production, sign-out clear, token never exposed to client bundles; `src/middleware.ts` gates routes at the edge using only the cookie's presence and an unverified expiry read (`src/lib/jwt.ts`), never the token value, plus same-origin `returnTo` sanitization (`src/lib/return-to.ts`). Adopt module-for-module with the §4.1 cookie-model decision applied.
- Typed document pipeline. `src/lib/engine/document.ts` (`defineEngineQuery`) mirrors engine SDL field-for-field, `src/lib/engine/documents.ts` hand-writes documents until codegen lands, and `documents.ts`' header declares a read-only phase guard (fail the suite if a read document ever mentions a mutation); the declared `documents.test.ts` was not present in the inspected tree, so the kickoff carries that guard as a test this project must actually write. `src/lib/engine/engine-fetch.ts` is the single server path: Bearer from the session cookie, `Part-Id`, `x-request-id`, `cache: "no-store"`, 15s timeout, 401 → sign-in redirect with validated `returnTo`, and engine errors mapped to a typed `EngineUnavailable` carrying the correlation id; `src/lib/engine/read.ts` returns `EngineRead` so RSCs render the honest banner.
- Availability-state kit. `src/components/kit/state-pill.tsx` renders status with always-present text, tone table, and unknown values shown verbatim and muted. Reuse as the base for the nine-state components.
- CSRF/origin-on-write for route handlers (`src/app/api/intake/route.ts` origin check; `src/lib/a2a/guard.ts#0` shared guard) and `Cache-Control: no-store` on A2A transcript reads. Fold into the one L2 guard (§4.2).

**Supplier-specific, does not carry over:** supplier entities/queries/roles; the static `SRE_PART_ID`/`SRE_ENDPOINT_ID` env model; the single-engine client (needs a dual-client split); the `role`-vs-`roles` claim shape settled by a gateway review, not copied; A2A agent uuids and endpoint defaults from `.env.example` (`A2A_AGENT_UUID=a2a-goose-agent` is supplier plumbing); the supplier screens, decision pages, intake routes, and their fixtures. Reference completion claims (W-0 onward) belong to that project only.

**Flag for Phase 0:** the reference has no visitor-intake, lead, or multi-tenant code at all — W-01's inbox, connection readiness, and enablement gates are genuinely new surfaces whose only reusable parts are the read/write path machinery above.

## 7. Phase-0 owner assignments (plan §12) with the decision each must make

| Owner | Must decide | Evidence needed |
|---|---|---|
| Session design | §4.1 cookie model (opaque server-held vs encrypted token), lifetimes, rotation, sign-out clearing scope and cached data, idle timeout behavior | Gateway confirmations 1–4 (§4.5); reference `session.ts` pattern |
| Gateway roles | Plan §2 capability → claim/permission mapping for all seven capabilities; membership enumeration operation (confirmation 3); how role checks surface (claims vs engine error codes) | Gateway role matrix; engine E-00 role/action matrix |
| Inbox / PII permission | Which permission gates contact-detail reads vs metadata rows; denied rendering (§5); export gate position; retention/security policy that export will eventually require | Marketing Engine inbox/export contract; engine plan §6 gates |
| Public-widget hosting | Where the widget/relay lives (site Worker host vs gateway-bound relay), visitor session and challenge path, disclosure/consent config source, non-PII notification ownership; the workbench's contract role per plan §5.3 | Agent plan §4, architecture §21; hosting owner for the reference site |
| Contract generation | Schema snapshot source (E-00), codegen pipeline into `src/gql`, persisted-document allowlist, fixture source for typing and component tests | Engine schema revision + fixtures (gateway confirmation 7) |
| Visual design | Semantic token set, nine-state components, RTL and localized disclosure rendering, accessibility bar (WCAG 2.2 AA per architecture §21.5) | Design tokens from the reference `globals.css` extended, not copied wholesale |
| Provider readiness | Ads scope as a Phase 2 gate: C28 credential caching remediation, live OpenAI certification status, Google adapter absence — all owned and verified in the Marketing Engine project; workbench only renders per-provider readiness later (plan §8.1) | Marketing Engine plan §8; architecture §22.1 |

Named per architecture §8: the main ownership risks to cover in W-00/W-01 are tenant leakage (engine/security owner), session design, and the Marketing gap register.

## 8. Implementation order with verification

Each slice ends green before the next starts. Global gate per slice: `typecheck`, `lint` (with layer zones), `production build`, targeted `vitest`. No slice reports done via fixtures alone.

| Step | Slice | Contents | Additional verification |
|---|---|---|---|
| W-00.1 | Scaffold | package.json (own lockfile), tsconfig strict, eslint with full layer zones, vitest, semantic tokens in `styles/globals.css` | Global gate. Lint zone tests: fixture violation fails (a known-bad import file in the lint test keeps the rule honest) |
| W-00.2 | Session/sign-in/scope shell | env zod boot config, `server/session.ts` (decided cookie model), `app/actions/auth.ts` sign-in/out, `middleware.ts` gate with sanitized returnTo | Component tests: token never serialized into props or reach client boundary (RSC snapshot props assertion + lint ban on client component importing `server/*`); expired/revoked → sign-in redirect with returnTo; sign-out clears cookie and any scope cache; unknown returnTo rejected |
| W-00.3 | Typed gateway clients + read path | `document.ts`/documents for Website Engine reads, Marketing wrappers for inbox/receipt operations, `EngineRead` error pattern, dual URL/endpoint env | Read-only phase guard test (no `mutation` in read documents, reference pattern); lint ban on gateway `fetch` outside `server/`; global gate |
| W-00.4 | Tenant scope | membership read, per-request scope derivation, switcher, Part-Id forwarding from verified scope | Component tests: wrong/stale tenant → permission-denied state, never data; scope not cached across users (`no-store` + cache-key assertions); CSRF origin-reject tests for every route handler guard; global gate |
| W-00.5 | Availability-state kit | nine-state components with text-carrying pills | Component tests: each state renders its label; unknown values verbatim-muted; global gate |
| W-01.1 | Sites | site list/detail reads against engine contract | Contract-typed results asserted against E-00 fixtures; unavailable → banner; global gate |
| W-01.2 | Assistant setup | config version, disclosures, locales, fields, retention, budgets, evaluation, fallback route; gate panel rendering missing gates with owner; enablement mutation via explicit decision flow | Component tests: gate-blocked config renders block state and no enablement control; green-connection indicator never bypasses the certification gate list; global gate |
| W-01.3 | Connections | Marketing connection rows: mapped endpoint/partition, contract version, readiness evidence, missing capabilities, last verification | Component tests: missing-capability rows show blocked state with gap text, not a working-looking control; global gate |
| W-01.4 | Leads inbox/detail | list from Marketing under user permission; detail (PII) behind permission; handoff metadata path for recovery correlation; health strip | Component tests: no PII permission → metadata-only rows + denied detail; no CRM controls anywhere (DOM assertion); empty only after successful authorized read; pending-reconciliation rows offer no blind retry; global gate |
| W-01.5 | Overview | composition of sites/assistant/leads/connections projections | Component tests on projection composition with mixed states (one blocked source never zeroes another panel); global gate |
| W-01 exit | Cross-service acceptance in UAT | signed-in operator sees a real authorized local receipt; a PII-permission-denied operator is denied correctly; replay exclusion confirmed in Marketing (engine E-LEAD/E-PII evidence) | Separately recorded evidence naming environment, contract versions, and remaining limits (plan §12; §5 gate). Mock/fixture screens stated as layout-only |

Plan §12 test areas exercised in this order: session/security (W-00.2–.4), lead pilot (W-01.1–.5 plus UAT), decisions/A2A later packages.

## 9. Deferred packages

| Package | Deferral reason (owning service gate not yet contractable) |
|---|---|
| W-02 Ads | Marketing Engine owns campaigns/decisions; provider gates (C28, OpenAI certification, Google adapter) are Phase 2 remediations in that project (architecture §22.1). Workbench would render readiness flags for a certification that does not yet exist |
| W-03 Content/review | Requires ContentVersion/DecisionRequest contracts and the engine's revision/human-principal guards (engine phase 3); exact-version review screens are meaningless without the immutable version/hash contract |
| W-04 Releases | Requires manifest/check/deploy contracts and CI fence (architecture §12); no disposable target exists before phase 4 |
| W-05 Locales/cutover | Depends on release contract and translation policy versions (phase 5–6 entry dependencies) |
| W-06 Performance/ops | Requires analytics/GEO contracts, A2A schedule and monitoring surfaces; the A2A relay ownership guard built in W-00 is its only Phase 0–1 artifact |
| W-07 Social | Phase 8, platform contracts, account/destination decisions per architecture §23 |

## 10. Known gaps in this analysis

- Gateway confirmations 1–3 (§4.5) remain open; the session cookie model and scope derivation are settled contingently on them. Until then, nothing in Step W-00.2 is implementable against the real gateway.
- The assistant setup screen's field list (plan §5.1) reads engine contracts (E-02) that are only named, not published; the gate panel is specified but gate names/values will follow E-00's gap register.
- The workbench's hosting decision for the public widget is a cross-project agreement (agent system §4.2, architecture §21) recorded here as required, not resolved.

## 11. Delivered scope (appended December 11, 2026)

The read-path wave delivered more than §8 originally staged while the §4.5 confirmations stayed open. W-00.1 (scaffold, layer zones, tokens), W-00.3 (typed document pipeline over the pinned engine schema snapshots v0.1–v0.7, mirrored at contract v0.7 in `src/gql/engine-schema.graphql` and validated by `tests/gql-contract.test.ts`) and W-00.5 (the nine-state kit) plus the W-00.4 scope resolver (`src/server/gateway-scope.ts`) are code-complete, together with the read-path screens of W-01, W-03, W-04, W-05, W-06 (performance/measurement only) and W-07 under `src/features` and `src/app/(operator)`.

Delivered does not mean live. §4.5's seven gateway confirmations still block the session: `src/server/session.ts` returns an explicit `pending-gateway-confirmation` outcome and every sign-in operation raises, `src/middleware.ts` is a documented pass-through, no transport is wired (`src/server/engine-read.ts`, `src/clients/gateway.ts`), and no route dispatches a request. Operator screens render the `gateway-confirmation-pending` state through `GatewayPendingScreen`; the state vocabulary is demonstrated with labeled fictional fixtures at `/states`. Not delivered: live sign-in/sessions, live Marketing intake (no real authorized local receipt), live social providers, the A2A relay runtime, and the W-02 ads screens (the Marketing surface is absent from the pinned snapshot). Per-package state is appended to plan §11; the checklist form and developer runbook are `GATEWAY_CONFIRMATION_CHECKLIST.md` in this directory.
