# Website Management Workbench — Development Plan

**Status:** Operators can sign in, select a tenant, administer accounts, read Engine records and record a content decision. The pilot still needs assistant configuration and an authorized Marketing inbox. See the [delivery plan](../../DEVELOPMENT_PLAN.md) and [gateway checklist](GATEWAY_CONFIRMATION_CHECKLIST.md).

**Version:** 1.1 · **Date:** December 23, 2026

**Project:** `C:\Users\bibo7\gitrepo\continuumint\website_management_workbench`

## 1. Purpose and references

Build the authenticated operator console for the website platform. Start with site/assistant setup, connection readiness and a restricted Marketing Engine lead inbox. Add ads through that service, then content governance, releases, performance/GEO insights and human-approved social publishing.

Follow the five-layer architecture, server-side session boundary and explicit decision surfaces in the
[Supplier Rating Workbench development plan](C:/Users/bibo7/gitrepo/abacusipllc/supplier_rating_workbench/docs/DEVELOPMENT_PLAN.md).
Reuse conventions and patterns after checking current implementation; supplier screens, roles, data and completion claims do not carry over.

System scope comes from the
[architecture plan v5](C:/Users/bibo7/gitrepo/project_drafts/multi_tenant_website_management/multi-tenant-website-management-architecture.md).
Companions are the
[Engine plan](../../website_management_engine/docs/DEVELOPMENT_PLAN.md) and
[Agent plan](../../website_management_agent_system/docs/DEVELOPMENT_PLAN.md).
Use `continuumint` as the project location instead of the architecture document's older proposed location.

## 2. Users, permissions and decision boundaries

The [Identity service](../../website_management_identity_engine/docs/DEVELOPMENT_PLAN.md) defines only platform admin and tenant admin. The table below describes product capabilities, not additional Identity roles. Each owning service must authorize its own actions; website membership alone grants neither contact access nor ad approval.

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

Use Next.js App Router, React Server Components, strict TypeScript and semantic design tokens, following the supplier workbench. Select supported dependency versions at implementation time and commit a project-specific lockfile; do not copy another project's credentials or `node_modules`.

| Layer | Planned folders | Import direction |
|---|---|---|
| L1 Foundation | `src/lib`, `src/types`, `src/gql`, `src/styles` | No higher layers |
| L2 Infrastructure | `src/server`, `src/clients` | L1 |
| L3 UI components | `src/components/ui`, `src/components/kit` | L1 |
| L4 Features | `src/features/<area>` | L1–L3 |
| L5 Routes | `src/app`, middleware | L1–L4 |

Mark infrastructure requiring secrets as server-only and enforce layer import boundaries with lint rules. Generate typed GraphQL documents from validated contracts when available; do not let client components invent privileged request bodies.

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

Planned structure:

```text
website_management_workbench/
  docs/DEVELOPMENT_PLAN.md
  src/
    app/
    features/
      sites/
      assistant/
      leads/
      connections/
      ads/
      content/
      translations/
      approvals/
      releases/
      performance/
      social/
      monitoring/
      agent/
      schedules/
    server/
    clients/
    components/
    types/
    gql/
    lib/
    styles/
  scripts/
  package.json
```

This is the intended future structure; only the development plan is created now.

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

Unsupported screens show an honest explanation and missing capability, with no working-looking action controls. Empty is shown only after a successful authorized read. Distinguish not connected, not available, loading, empty, stale, permission denied, failed, blocked and pending reconciliation.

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

The prior review identified provider-only adapter credential caching (C28), incomplete live OpenAI certification and no Google adapter. Reverify at implementation time; display missing capabilities instead of implying live support. Campaign changes and decisions call the old project's validated APIs under the human identity. Do not invent replacement website campaign APIs.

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

Prioritize W-01. An Engine read establishes what was recorded, not whether a provider acted. The [integration log](../../website_management_identity_engine/docs/decisions.tsv) records browser checks; its phase numbers are local to that work.

| Package | System phase | Implemented | Remaining acceptance work |
|---|---|---|---|
| W-00 Foundation | 0–1 | Sign-in/MFA, sealed session, tenant choice, administration, scoped reads and availability states | Verify revocation, origin checks and cache isolation on the deployment. `resolveSessionScope` takes the first listed site; require explicit selection for multi-site actions. **Gap-closing test: add `tests/session-revocation.test.ts` (revoked session cannot read or mutate), `tests/origin-rejection.test.ts` (cross-origin mutations rejected), `tests/rsc-cache-isolation.test.tsx` (cross-user lead results never share an RSC cache) and `tests/multi-site-selection.test.tsx` (multi-site actions require explicit selection after `resolveSessionScope` returns the first site).** |
| W-01 Lead pilot | 1 | Sites/Assistant, Connections and Leads read Engine data. Contact details remain denied. Overview has no health projection. | Add person-bound setup and activation, health, authorized Marketing inbox/detail and notification. Prove receipt visibility and cross-tenant denial with no CRM controls. **Gap-closing test: add `tests/features/setup-activation.test.tsx` (person-bound setup blocks until Marketing Engine certifies the gate), `tests/features/operator-health.test.tsx` (overview health projection sourced from the owning service), `tests/features/lead-receipt-visibility.test.tsx` (received lead visible to the permitted operator, denied to other tenants) and `tests/features/leads-cross-tenant-denial.test.tsx` (no CRM controls exposed).** |
| W-02 Ads | 2 | Deferred; no Ads route | Use Marketing-owned APIs for account readiness, exact-draft review and reports. Reject changed budgets or accounts. **Gap-closing test: deferred with the package; add `tests/features/ads-read.test.tsx`, `tests/features/ads-decision.test.tsx` and `tests/features/ads-budget-invalidation.test.tsx` only when the Marketing Engine ads surface lands.** |
| W-03 Content/review | 3 | Content reads and `src/server/content-decision.ts` bind the decision to the signed-in person, request, hash and revision. Ambiguous results trigger readback. | Finish draft editing, import review and version diffs. Retest stale, repeated, lost-response and service-principal cases. **Gap-closing test: add `tests/features/content-edit.test.tsx` (draft editing binds to revision), `tests/features/content-import-review.test.tsx` (import review surfaces provenance), `tests/features/content-version-diff.test.tsx` (source/version diff) and the four retry/conflict tests `tests/content-decision-stale.test.ts`, `tests/content-decision-repeated.test.ts`, `tests/content-decision-lost-response.test.ts`, `tests/content-decision-service-principal.test.ts`.** |
| W-04 Releases | 4 | Manifest, check and deployment reads | Review the complete authorized target and inputs. Distinguish dispatch from verified deployment and demonstrate rollback. **Gap-closing test: add `tests/features/release-target-review.test.tsx` (complete authorized target and inputs rendered), `tests/features/release-deploy-verified.test.tsx` (dispatch distinct from verified deployment) and `tests/features/release-rollback.test.tsx` (rollback path demonstrated).** |
| W-05 Locales/cutover | 5–6 | Locale coverage reads | Show missing and stale required translations, review RTL and reconcile migration evidence. **Gap-closing test: add `tests/features/locales-stale-required.test.tsx` (missing/stale required translations block), `tests/features/locales-rtl.test.tsx` (RTL rendering review) and `tests/features/locales-cutover.test.tsx` (migration reconciliation evidence).** |
| W-06 Performance/ops | 7 | Measurement and performance reads | Show source freshness, proposal provenance, monitoring and paused schedules. Require GW-C6 before operator chat; no chat decisions. **Gap-closing test: add `tests/features/measurement-freshness.test.tsx` (source freshness rendered, no fake zeros), `tests/features/performance-proposal-lineage.test.tsx` (proposal provenance linked to source content versions and metrics), `tests/features/monitoring-read.test.tsx` (monitoring surface), `tests/features/schedules-paused.test.tsx` (paused schedules visible), `tests/features/operator-chat-gate.test.tsx` (GW-C6 enforced before operator chat) and `tests/features/operator-chat-no-decisions.test.tsx` (chat never records a decision).** |
| W-07 Social | 8 | Social records and previews | Bind human decisions to the exact version and destination. Show partial and unknown outcomes and reconcile before retry. **Gap-closing test: add `tests/features/social-decision-binding.test.tsx` (decision bound to exact version and destination), `tests/features/social-partial-outcome.test.tsx` (partial destination success rendered per destination), `tests/features/social-revoke-credential.test.tsx` (revoked credential path) and `tests/features/social-reconcile.test.ts` (ambiguous outcome reconciles before retry).** |
| W-08 Capability guards across the operator surface | 2 | Capability guards cover `/admin/*` today (platform admin only); the operator surface (`/overview`, `/sites/*`, `/leads`, `/connections`, `/content`, `/locales`, `/release`, `/measurement`, `/performance`, `/social`) has no per-actor gate beyond sign-in. A tenant admin signed in today sees every screen, regardless of which tenant's data sits behind it. | Each operator screen refuses the signed-in person when the actor's role does not match the data. The sign-in gate stays as today; the per-screen check is additive. **Gap-closing test: add `tests/features/capability-guards.test.tsx` (platform admin sees tenant A's data, tenant admin sees it, an unrelated tenant admin gets permission denied on a foreign tenant).** |

<details>
<summary>Historical evidence pointers — December 11, 2026, before session integration</summary>

| Package | System phase | Deliverables | Done when | Delivered state (2026-12-11) | Evidence pointer |
|---|---|---|---|---|---|
| W-00 Foundation | 0–1 | Layers, typed clients, sign-in/session, scope selection, availability states | Token isolation, CSRF/origin and tenant tests pass | Foundation code-complete: layers, lint zones, document pipeline, scope resolver, nine-state kit, pending session seam. Cookie-model decision, sign-in and session wiring still blocked by §4.5 items 1–4 | `src/server/session.ts`, `src/types/gateway.ts`, `src/server/gateway-scope.ts`, `src/clients/gateway.ts`, `src/lib/availability-mapping.ts`, `src/components/kit/availability-state.tsx`, `src/gql/contract.ts`, `tests/lint-zones.test.ts`; `src/app/states` demonstrator |
| W-01 Lead pilot | 1 | Assistant setup, connection capability/readiness, inbox/detail and health | Real authorized local receipt visible; PII denied correctly; no CRM controls | Read-path screens code-complete behind a pending session; no CRM controls by contract. Live receipt, UAT cross-service acceptance and the PII-permission mapping (§4.5 item 2) not delivered | `src/features/sites/read.ts`, `src/features/assistant/`, `src/features/connections/read.ts`, `src/features/leads/`, `src/app/(operator)/{overview,sites,connections,leads}` |
| W-02 Ads | 2 | Marketing-owned account/draft/review/report views | Provider/account gates visible and exact-draft decisions tested | Deferred; no ads feature or route exists. The Marketing surface is absent from the pinned contract snapshot (v0.7) and the provider gates remain Phase-2 remediations in the Marketing Engine project | none; plan §8.1 and kickoff §9 remain the spec |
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

Do not equate a working fixture screen with live Marketing, analytics, ads or social certification. Preserve sanitized evidence and state which integration is blocked. Before implementation, assign owners for session design, gateway roles, inbox/PII permission, public-widget hosting, contract generation, visual design and provider readiness.

## 13. Evidence index

This section maps each delivery package (W-00 through W-08) and the cross-cutting transport seam to the test files that exercise it today. Paths are project-root relative. The lists below only describe what is currently exercised; the gap-closing tests named in §11 are recorded separately and are not yet on disk. Files named in this index were verified to exist as of 2026-12-24.

| Package | Test files (project-root relative) |
|---|---|
| W-00 Foundation | `tests/admin-actions.test.ts`, `tests/gateway-scope.test.ts`, `tests/gateway-client.test.ts`, `tests/identity-client.test.ts`, `tests/identity-gateway.test.ts`, `tests/availability-mapping.test.ts`, `tests/availability-state.test.tsx` |
| W-01 Lead pilot | `tests/features/sites-read.test.ts`, `tests/features/assistant-read.test.tsx`, `tests/features/connections-read.test.ts`, `tests/features/leads-read.test.tsx`, `tests/features/leads-detail-read.test.tsx` |
| W-02 Ads | _none — package deferred; no ads route or test files exist yet_ |
| W-03 Content/review | `tests/features/content-read.test.ts`, `tests/features/content-decision-panels.test.tsx`, `tests/content-decision.test.ts` |
| W-04 Releases | `tests/features/release-read.test.ts` |
| W-05 Locales/cutover | `tests/features/locales-read.test.tsx` |
| W-06 Performance/ops | `tests/features/measurement-read.test.tsx`, `tests/features/performance-read.test.tsx` |
| W-07 Social | `tests/features/social-read.test.tsx` |
| W-08 Capability guards | `tests/features/capability-guards.test.tsx` || Transport seam (cross-cutting: HTTP engine transport, live document reads, GraphQL contract and read-only posture) | `tests/engine-transport.test.ts`, `tests/engine-live-documents.test.ts`, `tests/gql-contract.test.ts`, `tests/gql-read-only.test.ts` |

No existing reference project, production website, Marketing Engine deployment or external account is modified by this planning setup.
