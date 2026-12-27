# Workbench development plan

## Consolidated platform alignment

This plan covers Workbench screens and interaction contracts. The [platform plan](https://github.com/continuumint/website_management_platform/blob/main/docs/DEVELOPMENT_PLAN.md) defines release gates and the [task tracker](https://github.com/continuumint/website_management_platform/blob/main/docs/PHASE_TASKS.md) tracks assignments.

### Navigation and feature control

Select an authorized tenant and then an explicit site, with pagination and no implicit first-site selection for writes. Platform administrators manage tenant entitlements; tenant administrators configure permitted site features. Show grant, requested enablement, readiness, effective state and missing prerequisites separately. Recheck permissions on every server action. A revoked grant blocks new work; regrant does not activate the site. Use expected revisions and display conflicts rather than overwriting changes.

### Operator assistant

Provide an authenticated, platform-wide chat surface separate from the public visitor widget. Show selected scope, source links, tool outcomes and explicit previews for draft writes. Start a new task on scope change, support cancellation and handle expired or revoked sessions. Never render contact PII in assistant context or send credentials to the browser. Link to normal review screens for human decisions; chat cannot approve, publish, spend or post.

| Phase | Workbench deliverable | Acceptance |
|---|---|---|
| 0–1 | Pin schemas and role/action checks; implement site picker, feature controls, assistant setup and Marketing-backed authorized inbox. | P1-01–05, UI-01/02, LEAD-06 |
| 2 | Show Marketing account readiness and exact draft decisions, never infer spend approval from a feature switch. | ADS-01–04, P2-01 |
| 3 | Add content editor, diff, version history and stale-review handling. | REV-01–03, P3-01 |
| 4 | Show PR head/merge, checks, release authorization, verified runtime and rollback status. | P4-02, DEP-01–04 |
| 5–6 | Display locale lineage, required blockers, optional omissions and cutover evidence. | REL-01, IMP-02, P6-01–03 |
| 7 | Add source-linked operator chat, scoped tasks, confirmations and denied/unavailable states. | GW-C6, P7-02–04 |
| 8 | Review exact social variants per destination and show partial/unknown outcomes. | SOC-01–04 |

### Verification

Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. Test two tenants and multiple sites, stale form revisions, revoked membership, cross-origin writes and service outages. A hidden button is not authorization: the owning service must reject a direct request. Distinguish loading, empty, blocked, stale and unavailable data. Report skipped live tests separately; only target-deployment evidence closes a live gate.

**Status:** sign-in, administration, nine Engine screens and content decisions work locally; not approved for public use · **Version:** 1.3 · **Updated:** 2026-12-25

This plan defines the operators' console: what each screen shows, who may act and what is still missing.

| You want to… | Go to |
|---|---|
| Know who may do what | [2. Users and permissions](#2-users-permissions-and-decision-boundaries) |
| Understand how a request flows | [3. Architecture](#3-stack-layers-and-request-architecture) |
| Find where a screen's data comes from | [4. Screens](#4-screen-inventory-and-source-of-truth) |
| See what is done and what is next | [11. Delivery backlog](#11-delivery-backlog) |
| Find the test for a package | [13. Evidence index](#13-evidence-index) |

### Next for the pilot

1. Let a person configure and activate the assistant.
2. Show contacts from an authorized Marketing inbox.
3. Add a site picker. The console always uses the tenant's first site.
4. Fill Overview with health data from the owning services.

## 1. Purpose

The Workbench is the signed-in console for the website platform. The pilot needs assistant setup, connection readiness and a restricted lead inbox. Content governance, releases, performance and social review build on that. Advertising, if added, goes through Marketing.

[Architecture v5](../../../project_drafts/multi_tenant_website_management/multi-tenant-website-management-architecture.md), kept outside this repository, sets the system scope. Where it names an older project location, use `continuumint`. The layered structure follows the Supplier Rating Workbench, another outside project. Only its patterns were reused, not its screens, roles or data.

Related plans: [Engine](../../website_management_engine/docs/DEVELOPMENT_PLAN.md), [Agent](../../website_management_agent_system/docs/DEVELOPMENT_PLAN.md) and [Identity](../../website_management_identity_engine/docs/DEVELOPMENT_PLAN.md).

## 2. Users, permissions and decision boundaries

The [Identity service](../../website_management_identity_engine/docs/DEVELOPMENT_PLAN.md) defines only platform admin and tenant admin. **The table below describes kinds of work, not extra roles.** Each owning service must authorize its own actions; website membership alone grants neither contact access nor ad approval.

| User capability | Main work | Server enforcement |
|---|---|---|
| Tenant administrator | Sites, assistant policy and scoped connections | Website Engine authorizes tenant/site management |
| Lead operator | Read lead inbox/detail and operational status | Marketing Engine authorizes PII access, filtering and export |
| Editor | Draft content, translation requests and enhancement proposals | Engine checks revision and site rights |
| Reviewer/publisher | Review exact content and authorize release | Engine validates human identity, subject hash, action and target |
| Ad operator/approver | Inspect drafts, budgets, readiness and explicit decisions | Marketing Engine checks account permissions and spend rules |
| Social reviewer | Review platform/account previews and schedule | Website Engine binds approval to exact post version/destination |
| Viewer | Read permitted status and evidence | Service applies scope and redaction |

The signed-in person is the actor. No form accepts `approved_by` or an alternative actor. Chat provides drafts and navigation; all human decisions use explicit review screens. A website approval never substitutes for a Marketing Engine ad decision. Controls may be hidden or disabled for usability, but the owning service enforces permission.

## 3. Stack, layers and request architecture

The Workbench uses the Next.js App Router, React Server Components, strict TypeScript and shared design tokens. Lint rules enforce the layers below.

| Layer | Folders | May import |
|---|---|---|
| L1 Foundation | `src/lib`, `src/types`, `src/gql`, `src/styles` | No higher layers |
| L2 Infrastructure | `src/server`, `src/clients` | L1 |
| L3 UI components | `src/components/kit` | L1 |
| L4 Features | `src/features/<area>` | L1–L3 |
| L5 Routes | `src/app`, middleware | L1–L4 |

Modules that use secrets are marked server-only. GraphQL documents are typed and checked against the Engine's schema, so client components cannot make up a request.

The diagram shows the target system. The Marketing connection and the A2A relay are not delivered.

```mermaid
flowchart LR
    Browser["Operator browser"] --> Routes["Next.js routes and server actions"]
    Routes --> Session["Server-only session and request checks"]
    Session --> Gateway["Gateway with authenticated user scope"]
    Gateway --> Website["Website Engine"]
    Gateway --> Marketing["Marketing Engine: leads and ads"]
    Routes --> A2A["Owned-task A2A relay"]
    A2A --> Agent["Website agent runtime"]
    Website --> WDB[("Website database")]
    Marketing --> MDB[("Marketing database")]
```

The workbench has no business database, provider SDK, campaign engine or background publisher. Public visitor chat uses a separate host-bound relay and visitor session, not operator cookies or operator A2A authority.

See [AGENTS.md](../AGENTS.md#layout) for the source layout.

## 4. Screen inventory and source of truth

| Area | Core behavior | Authoritative source | Phase |
|---|---|---|---|
| Sign-in / scope | Verified identity; permitted tenant/site switch; session expiry | Gateway identity | 0–1 |
| Overview | Pilot health, pending work and source-specific readiness | Owning-service projections | 1 onward |
| Sites / Assistant | Knowledge scope, version, locale disclosures, fields, budgets and enablement gates | Website Engine | 1 |
| Leads | Authorized inbox, source/consent evidence, receipt state and detail | Marketing Engine; website handoff metadata for recovery | 1 |
| Connections | Tenant/site mappings, missing capabilities and last verification | Owning service | 1 onward |
| Ads | OpenAI/Google account readiness, drafts, reviews, execution/reconciliation and reports | Marketing Engine only | 2 |
| Content | Collections, drafts, immutable versions, locale lineage and import provenance | Website Engine | 3 |
| Approvals | Exact subject diff, evidence, destination/action, approve/reject/request changes | Decision-owning service | 3 onward |
| Releases | Manifest completeness, checks, target authorization and verified deployment history | Website Engine and observed provider evidence | 4 |
| Translations | Required/optional locales, source version and stale review state | Website Engine | 5 |
| Performance | GA4/Search Console, GEO observations, freshness and improvement proposals | Website evidence; ad/lead aggregates separately labeled | 5–7 |
| Social | LinkedIn/X/Bluesky variants, previews, account-specific approval and results | Website Engine | 8 |
| Monitoring / Agent / Schedules | Events, owned task streams, paused schedules and gated activation | Website Engine and verified A2A contracts | 7 onward |

This table is the target. [Section 11](#11-delivery-backlog) tracks delivery; the [route inventory](#what-each-route-shows) describes the current screens.

A screen without a working source explains what is missing and shows no controls that look usable. "Empty" appears only after a successful, authorized read. The other states are not connected, not available, loading, stale, permission denied, failed, blocked and pending reconciliation.

## 5. Lead-first operator and visitor experience

### 5.1 Operator setup

The setup screen must show the active configuration version, approved public knowledge, supported locales, AI disclosure, contact purpose, minimal lead fields, retention/contact policy, model/provider terms, abuse controls, budgets, evaluation result and fallback contact route.

Enablement is blocked until Marketing Engine certifies durable local-only intake, unique idempotency/receipt lookup, restricted inbox and CRM replay exclusion. A green connection indicator is not proof of these capabilities.

### 5.2 Lead inbox

Read leads through Marketing Engine under the signed-in user's scoped permission. Show site/source, submission time, local receipt, consent/purpose version and operational state. Open contact details only for permitted users. Never expose a global inbox through a public receipt endpoint.

Received means durably collected, not contacted, qualified or forwarded. There is no CRM forwarding control. Export remains gated behind explicit PII capability and an agreed retention/security policy; it is not necessary for the first pilot.

Internal new-lead notifications contain site/time and an inbox link, with no contact details or transcript. Delivery failure appears as operator health and does not retract the visitor's receipt.

### 5.3 Public widget coordination

The embedded widget belongs to the public site integration rather than the authenticated workbench. Agree its design and contracts here: keyboard navigation, focus handling, screen-reader status, localized disclosure/consent, RTL, message limits, accessible anti-abuse path, contact fallback and honest pending state.

Use structured fields and a final review card. A changed field requires renewed confirmation. Avoid sending contact PII to model prompts when structured collection suffices. Do not expose gateway tokens, tenant selectors or operator task identifiers.

```mermaid
flowchart TD
    Setup["Operator reviews assistant config"] --> Gates{"Pilot readiness passed?"}
    Gates -->|No| Block["Show missing gate and owner"]
    Gates -->|Yes| Enable["Authorize enablement"]
    Enable --> Chat["Visitor asks site question"]
    Chat --> Review["Visitor reviews fields and contact purpose"]
    Review --> Confirm{"Confirm submission?"}
    Confirm -->|No| Edit["Edit or cancel"]
    Confirm -->|Yes| Submit["Bound local-only lead handoff"]
    Submit --> Receipt["Received, pending or failed"]
    Receipt --> Inbox["Authorized operator reads Marketing inbox"]
```

## 6. Authentication, request security and tenant context

Keep tokens out of browser JavaScript, serialized props, URLs, logs, analytics and local storage. The server seals the session in `wb_session` and temporary MFA state in `wb_mfa`. Verify cookie size, Secure/httpOnly/SameSite settings, rotation and invalidation on the operator origin.

Verify origin/CSRF protection for mutations and secure cookie/session rotation. Clear session and cached scope on sign-out and expiry. Use authorized tenant/site context on every request and server action; a browser-selected partition is not authority.

Use request-scoped or correctly user/tenant-keyed data access and explicit cache policy for authenticated and PII data. Do not place cross-user lead results in a shared RSC cache. Restrict redirect targets and sanitize rendered content.

The A2A relay checks task ownership on create/resume/stream/cancel and reconnect. Hashed task IDs supplement ownership checks but cannot replace them. Never relay arbitrary user-selected URLs or credentials.

## 7. Exact-version human review

Review screens show the actual immutable version/hash, before/after diff, evidence, locale/source lineage, target/account, action, schedule/budget where relevant and current decision prerequisites. Do not preselect approve or blur an agent recommendation into an official decision.

```mermaid
sequenceDiagram
    participant H as Signed-in reviewer
    participant B as Workbench server
    participant G as Gateway
    participant O as Owning service
    H->>B: Open exact-version review
    B->>G: Read subject and review prerequisites
    G->>O: Authorized scoped request
    O-->>B: Immutable version, hash and allowed actions
    B-->>H: Render diff, evidence and destination
    H->>B: Explicit decision on shown subject
    B->>G: Forward user identity and exact binding
    G->>O: Revalidate current subject and permission
    alt Authorized and unchanged
        O-->>B: Durable decision receipt
        B-->>H: Show recorded outcome
    else Stale or forbidden
        O-->>B: Conflict or denial
        B-->>H: Refresh and review again
    end
```

The owning service is Website Engine for content/release/social and Marketing Engine for ads. Prevent double-click duplicates with server idempotency; disabling a button alone is insufficient. Unknown mutation outcomes show pending and reconcile the same identity before offering retry.

## 8. Ads, performance and social behavior

### 8.1 Ads

OpenAI Ads and Google Ads are the initial providers, managed only by Marketing Engine. Show readiness separately for each tenant/account/provider, including auth, isolation, draft approval, spend policy, reporting freshness and certification evidence.

An earlier review of Marketing found credentials cached by provider only (C28), incomplete live certification for OpenAI Ads and no Google Ads adapter. Recheck these before building anything, and show missing capabilities honestly. Campaign changes and decisions call Marketing's own APIs as the signed-in person. Do not create campaign APIs in the Website Engine.

Show currency, timezone, budget, action, account, full draft revision and spend implications before approval. Changes invalidate stale review. Activation, budget increase, pause and unknown-write recovery follow Marketing Engine authority.

### 8.2 Performance, GEO and enhancement proposals

Show distinct panels for GA4, Search Console, GEO, paid reporting and local lead aggregates. Every chart/table identifies source, property/account, time window, timezone, freshness and completeness. Unavailable metrics are not zero.

GEO views show controlled query/locale cohorts, observation time, provider/model surface where known, citation evidence and `cited`, `not-observed`, `unavailable`, `not-checked`. Avoid presenting these samples as universal visibility scores.

An enhancement proposal links exact source content versions, baseline/comparison windows, metric/GEO evidence, hypothesis, proposed text and limitations. Accepting a proposal creates or updates a reviewable draft; it does not approve or publish. Paid/social promotion and attribution changes remain visible confounders.

### 8.3 Social

Support LinkedIn, X and Bluesky only initially. Provide platform-specific previews, destination/account, immutable post hash, media/link metadata, schedule window, approval receipt and per-destination results.

Changing content, account or material schedule invalidates approval. No auto-post toggle on a website release and no replies/DMs. On ambiguous writes, show reconciliation progress and evidence; never encourage a blind retry. A provider accepting a request is not necessarily a verified published post.

## 9. Read models and UI associations

The workbench owns no persistence schema. This logical ER diagram describes associations it reads, including service boundaries.

```mermaid
erDiagram
    SITE ||--o{ ASSISTANT_CONFIG_VERSION : configured_by
    SITE ||--o{ MARKETING_CONNECTION : maps
    SITE ||--o{ LEAD_HANDOFF : tracks_metadata
    CONTENT_VERSION ||--o{ DECISION_REQUEST : reviewed_through
    DECISION_REQUEST ||--o{ APPROVAL_DECISION : records
    RELEASE_MANIFEST ||--o{ DEPLOY_RUN : drives
    SITE ||--o{ METRICS_SNAPSHOT : measured_by
    SITE ||--o{ GEO_OBSERVATION : observed_for
    CONTENT_INSIGHT ||--o{ ENHANCEMENT_PROPOSAL : motivates
    SOCIAL_POST_VERSION ||--o{ SOCIAL_PUBLICATION : distributes
    MARKETING_LEAD ||--o{ MARKETING_LEAD_RECEIPT : acknowledged_by
    MARKETING_AD_DRAFT ||--o{ MARKETING_AD_DECISION : reviewed_by
```

Marketing entities remain remote read models; no cross-database FK or duplicate website storage is implied. Lead handoff detail must correlate only through the authorized service mapping.

## 10. UX and accessibility quality bars

Use semantic color/type/spacing tokens and clear source/status labels. Ensure keyboard-operable forms, visible focus, screen-reader announcements, accessible dialogs, readable contrast and responsive layouts. Test RTL and localized dates/number formats when locales are introduced.

Long tasks show correlation, stage, last evidence and next permitted action, not invented progress percentages. Partial social results stay per destination; partial analytics show missing sources. Error messages distinguish retryable transport failures from policy/permission blockers without exposing internal credentials or PII.

Display content and human decisions separately from agent suggestions. Keep review buttons in dedicated decision surfaces and contextual links elsewhere. Avoid unsupported dashboard counts and fictional production data; any fixtures are labeled fictional.

## 11. Delivery backlog

W-01 comes first. Reading a record from the Engine shows what was recorded, not what a provider did. The [decision log](../../website_management_identity_engine/docs/decisions.tsv) records the browser checks; its phase numbers belong to that work, not to the column below.

| Package | System phase | Works today | Still needed |
|---|---|---|---|
| W-00 Foundation | 0–1 | Sign-in, one-time codes, sealed session, tenant choice, administration, tenant-scoped reads and availability states | Prove revocation, origin checks and cache isolation on the deployment. Require a site choice before any action that depends on the site. |
| W-01 Lead pilot | 1 | Sites, Connections and Leads show Engine records. Contact details stay denied. | Assistant setup and activation, health data, a Marketing inbox and notifications. Prove that a receipt is visible to its tenant only. |
| W-02 Ads | 2 | Nothing; deferred | Marketing's APIs for account readiness, exact-draft review and reports. Refuse a changed budget or account. |
| W-03 Content and review | 3 | Document list, decision queue, and approve or reject as the signed-in person. An unclear result is read back. | Draft editing, import review and version comparison |
| W-04 Releases | 4 | Manifests, items and deployment runs, read-only | Review the full target and inputs. Separate "dispatched" from "verified". Show rollback. |
| W-05 Languages and cutover | 5–6 | Policies and artifacts, read-only | Show missing and stale translations. Review right-to-left layouts and migration evidence. |
| W-06 Performance and operations | 7 | Measurement and performance records, read-only | Source freshness, proposal history, monitoring and paused schedules. Operator chat needs GW-C6 and never makes decisions. |
| W-07 Social | 8 | Drafts, versions and results, read-only | Decisions bound to an exact version and destination. Partial and unknown outcomes, reconciled before any retry. |
| W-08 Capability guards | 2 | Administration screens check roles. At `80c3dd9`, operator reads rely on signed-in scope, not a screen-specific role check. | Verify a guard before every read, separate viewer and administrator rights and prove denial at both route and action. |

**W-08 acceptance.** Before reading, admit only a platform administrator or an active member of the chosen tenant. Deny strangers without revealing other tenant names. Distinguish an unavailable Identity service from denied membership. Membership alone must not grant editing, review or provider actions. The owning service still authorizes every action.

### Tests still needed

None of these files exists yet. The names are suggestions.

| Package | To prove | Suggested file |
|---|---|---|
| W-00 | A revoked session can neither read nor change anything | `tests/session-revocation.test.ts` |
| W-00 | Changes sent from another origin are refused | `tests/origin-rejection.test.ts` |
| W-00 | People never share cached lead results | `tests/rsc-cache-isolation.test.tsx` |
| W-00 | An action on a tenant with several sites needs a site choice | `tests/multi-site-selection.test.tsx` |
| W-01 | Setup is blocked until Marketing is certified | `tests/features/setup-activation.test.tsx` |
| W-01 | Overview health comes from the owning service | `tests/features/operator-health.test.tsx` |
| W-01 | A received lead is visible to its operator and hidden from other tenants | `tests/features/lead-receipt-visibility.test.tsx` |
| W-01 | Other tenants are denied, and no CRM controls appear | `tests/features/leads-cross-tenant-denial.test.tsx` |
| W-02 | Ads reads, decisions and budget changes, once the package starts | `tests/features/ads-read.test.tsx`, `ads-decision.test.tsx`, `ads-budget-invalidation.test.tsx` |
| W-03 | Draft edits are tied to a revision | `tests/features/content-edit.test.tsx` |
| W-03 | Imports show where content came from | `tests/features/content-import-review.test.tsx` |
| W-03 | Versions can be compared | `tests/features/content-version-diff.test.tsx` |
| W-03 | Stale, repeated, lost-response and service-account decisions are handled | `tests/content-decision-stale.test.ts`, `content-decision-repeated.test.ts`, `content-decision-lost-response.test.ts`, `content-decision-service-principal.test.ts` |
| W-04 | The complete target and inputs are shown | `tests/features/release-target-review.test.tsx` |
| W-04 | A dispatched deployment is not shown as verified | `tests/features/release-deploy-verified.test.tsx` |
| W-04 | Rollback works | `tests/features/release-rollback.test.tsx` |
| W-05 | Missing or stale required translations block | `tests/features/locales-stale-required.test.tsx` |
| W-05 | Right-to-left layouts render correctly | `tests/features/locales-rtl.test.tsx` |
| W-05 | Migration evidence is reconciled | `tests/features/locales-cutover.test.tsx` |
| W-06 | Freshness is shown, and missing data is never zero | `tests/features/measurement-freshness.test.tsx` |
| W-06 | A proposal links to its source versions and metrics | `tests/features/performance-proposal-lineage.test.tsx` |
| W-06 | Monitoring and paused schedules are visible | `tests/features/monitoring-read.test.tsx`, `schedules-paused.test.tsx` |
| W-06 | Chat needs GW-C6 and never records a decision | `tests/features/operator-chat-gate.test.tsx`, `operator-chat-no-decisions.test.tsx` |
| W-07 | A decision is tied to an exact version and destination | `tests/features/social-decision-binding.test.tsx` |
| W-07 | Partial results are shown per destination | `tests/features/social-partial-outcome.test.tsx` |
| W-07 | A revoked credential is handled | `tests/features/social-revoke-credential.test.tsx` |
| W-07 | An unclear result is reconciled before a retry | `tests/features/social-reconcile.test.ts` |

Some W-03 cases may already be covered in `tests/content-decision.test.ts`. Check it before adding files.

### Historical status

<details>
<summary>Status on December 11, 2026, before sign-in was connected. Superseded by the table above.</summary>

| Package | System phase | Deliverables | Done when | Delivered state (2026-12-11) | Evidence pointer |
|---|---|---|---|---|---|
| W-00 Foundation | 0–1 | Layers, typed clients, sign-in/session, scope selection, availability states | Token isolation, CSRF/origin and tenant tests pass | Foundation code-complete: layers, lint zones, document pipeline, scope resolver, nine-state kit, pending session seam. Cookie-model decision, sign-in and session wiring still blocked by §4.5 items 1–4 | `src/server/session.ts`, `src/types/gateway.ts`, `src/server/gateway-scope.ts`, `src/clients/gateway.ts`, `src/lib/availability-mapping.ts`, `src/components/kit/availability-state.tsx`, `src/gql/contract.ts`, `tests/lint-zones.test.ts`; `src/app/states` demonstrator |
| W-01 Lead pilot | 1 | Assistant setup, connection capability/readiness, inbox/detail and health | Real authorized local receipt visible; PII denied correctly; no CRM controls | Read-path screens code-complete behind a pending session; no CRM controls by contract. Live receipt, UAT cross-service acceptance and the PII-permission mapping (§4.5 item 2) not delivered | `src/features/sites/read.ts`, `src/features/assistant/`, `src/features/connections/read.ts`, `src/features/leads/`, `src/app/(operator)/{overview,sites,connections,leads}` |
| W-02 Ads | 2 | Marketing-owned account/draft/review/report views | Provider/account gates visible and exact-draft decisions tested | Deferred; no ads feature or route exists. The Marketing contract and provider gates remain Phase 2 dependencies. | See §8.1 |
| W-03 Content/review | 3 | Drafts, imports, source/version diffs and approval queue | Stale versions and service principals cannot decide | Read-path screens code-complete behind a pending session from the published contract; decision flow rendered as prose, no mutation dispatch | `src/features/content/`, `src/app/(operator)/content` |
| W-04 Releases | 4 | Manifest/checks/target review, deployment evidence and recovery | Verified deployment distinct from dispatch; uncertainty handled | Read-path screens code-complete behind a pending session; manifest/check/deploy facts render as recorded reads only | `src/features/release/`, `src/app/(operator)/release` |
| W-05 Locales/cutover | 5–6 | Coverage, stale translations, RTL and migration reconciliation | Required locales block correctly and cutover evidence reviewable | Read-path screens code-complete behind a pending session; RTL and localized disclosure rendering not yet exercised | `src/features/locales/`, `src/app/(operator)/locales` |
| W-06 Performance/ops | 7 | Source-specific analytics/GEO, proposals, monitoring, agent relay and paused schedules | No fake zeros, no chat decisions, task ownership and provenance pass | Performance and measurement read-path screens code-complete behind a pending session. Monitoring/agent/schedules surfaces, operator chat and the A2A relay runtime are NOT delivered | `src/features/performance/`, `src/features/measurement/`, `src/app/(operator)/{performance,measurement}` |
| W-07 Social | 8 | Three platform previews, account-bound decisions, schedule/results/recovery | Exact-version invalidation and partial/unknown outcomes pass | Read-path previews code-complete on contract v0.7 (engine commit b88d40db9d994c6427bbbb03b6e9afcf86665cfa) behind a pending session; publishing rendered as prose, no live platform calls | `src/features/social/`, `src/app/(operator)/social` |

</details>

## 12. Validation and implementation handoff

| Test area | Minimum scenarios |
|---|---|
| Session/security | Expired login, revoked permission, wrong tenant, CSRF, token leakage, protected data caching |
| Lead pilot | Missing Marketing capability; no PII permission; confirmed receipt; pending submit; accessible fallback |
| Decisions | Agent principal, forged actor field, stale hash, wrong target/account, repeated click and lost receipt |
| Ads | One provider ready and another blocked; changed budget/account invalidates approval; source-specific reports |
| Content/releases | Source diff, missing locale, failed checks, deployment dispatched versus verified, rollback evidence |
| Analytics/GEO | Unavailable/stale/suppressed inputs, empty successful result, controlled observation evidence and proposal lineage |
| Social | Edited post/account, partial destination success, revoked credential and ambiguous provider outcome |
| A2A | Task ownership, SSE reconnect, cancellation and session expiry |
| Accessibility | Keyboard, focus, announcements, mobile, RTL and disclosure/confirmation localization |

Use component tests for meaningful state and interaction behavior, typed contract checks, browser tests against seeded fictional fixtures, and separately recorded cross-service acceptance. Run typecheck, lint, production build and relevant tests before certifying a UI phase.

Do not equate a working fixture screen with live Marketing, analytics, ads or social certification. Preserve sanitized evidence and state which integration is blocked. Owners are still needed for contact-access permission, public widget hosting and provider readiness.

## 13. Evidence index

These tests exist today. Paths start at the project folder. For the gaps, see [Tests still needed](#tests-still-needed).

| Package | Test files |
|---|---|
| W-00 Foundation | `tests/session.test.ts`, `middleware.test.ts`, `return-to.test.ts`, `identity-client.test.ts`, `identity-gateway.test.ts`, `gateway-client.test.ts`, `gateway-scope.test.ts`, `admin-actions.test.ts`, `availability-mapping.test.ts`, `availability-state.test.tsx`, `kit-shell.test.tsx`, `lint-zones.test.ts` |
| W-01 Lead pilot | `tests/features/sites-read.test.ts`, `assistant-read.test.tsx`, `connections-read.test.ts`, `leads-read.test.tsx`, `leads-detail-read.test.tsx` |
| W-02 Ads | None; the package is deferred |
| W-03 Content and review | `tests/content-decision.test.ts`, `tests/features/content-read.test.ts`, `tests/features/content-decision-panels.test.tsx` |
| W-04 Releases | `tests/features/release-read.test.tsx` |
| W-05 Languages and cutover | `tests/features/locales-read.test.tsx` |
| W-06 Performance and operations | `tests/features/measurement-read.test.tsx`, `tests/features/performance-read.test.tsx` |
| W-07 Social | `tests/features/social-read.test.tsx` |
| W-08 Capability guards | Require `tests/features/capability-guards.test.tsx` on the release revision plus browser and direct-action denial evidence. |

## Gateway confirmations

Each owner must repeat the checks on the target deployment. Local tests do not close a deployment gate. None of the checks grants access to Marketing contacts.

| ID | Local contract | Evidence required |
|---|---|---|
| GW-C1 | `identity.ts` uses `login`, `loginWithMfa`, `refreshToken`, `logout`, `me` and `activeTenants`. The server refreshes within 60 seconds of expiry. Middleware checks cookie presence, not authority. | Exercise MFA, refresh, same-site return paths, sign-out and denial on the next request after revocation. |
| GW-C2 | `readPrincipalClaims` derives the account and role capabilities from `me`. | Verify platform and tenant administration separately. Test screen guards and direct actions against missing or revoked roles. |
| GW-C3 | Identity supplies memberships; Engine `siteList` is limited to the selected tenant. `resolveSessionScope` currently takes the first site. | Distinguish no membership, no site and failed read. Require an explicit paginated site picker before multi-site writes; reject forged or stale scope. |
| GW-C4 | Only the server sets `wb_session` and `wb_mfa` or sends tokens to the services. | Confirm secure, HTTP-only cookies, the public origin and rejection of cross-origin writes. |
| GW-C5 | `LiveEngineReadTransport` sends the token and verified `Part-Id` to `WMS_ENGINE_URL`. | Preserve field errors and top-level GraphQL errors. Render transport failures as unavailable, authorization refusals as denied and only a successful authorized read without data as empty. |
| GW-C6 | **Open.** The authenticated A2A operator relay is a specification, not a working route. | Verify task ownership, stream resume, cancellation, revocation and context reset. A visitor widget is not evidence. |
| GW-C7 | `src/gql/engine-schema.graphql` pins Engine v0.8 (`e0736e5`). | Compare the deployed schema, refresh on change and rerun `tests/gql-contract.test.ts` against all documents. |

### What each route shows

| Route | Behavior and limits |
|---|---|
| `/sign-in`, `/sign-in/mfa`, `/sign-out` | Generic sign-in refusals, challenge only when requested, then end both browser and Identity sessions on logout. |
| `/scope`, `/overview` | Choose a tenant, inspect selection or switch. Overview has no connected health data. |
| `/sites`, `/connections`, `/leads` | Site readiness, mappings and handoff metadata. No Marketing inbox or contact values. |
| `/content` | Documents and review queue. Send request ID, subject hash and revision, never a client-supplied approver. Read back after a lost response before reporting success. |
| `/release`, `/locales`, `/measurement`, `/performance`, `/social` | Read-only records. A record does not establish that a provider acted. |
| `/admin/tenants`, `/admin/platform-admins` | Platform administration only. |
| `/admin/accounts`, `/admin/members` | Account and membership administration within the actor's authorized scope. |
| `/states` | Nine availability states using fictional data. There is no `/ads` route. |

Use Node.js 20.9 or later and the [server settings](../AGENTS.md#set-up-and-test). `npm run dev` serves the console locally. Run the [verification checks](#verification), then `npm run start` for the production build. Record the stack, revision and skipped live tests. Test blocked scope and disconnected sites separately from an empty list.
| Engine connection and contract | `tests/engine-transport.test.ts`, `engine-live-documents.test.ts`, `gql-contract.test.ts`, `gql-read-only.test.ts` |
| All operator screens | `tests/operator-pages.test.tsx`, `operator-live-screens.test.tsx`, `seed-demo-rows.test.ts` |

`engine-live-documents.test.ts` skips unless the stack and a test account are configured.
