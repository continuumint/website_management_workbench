# Workbench gateway checklist

**Updated:** 2026-12-25

This page explains how the console connects to Identity and the Engine, what is still unconfirmed and what each route shows. The [platform plan](../../website_management_platform/docs/DEVELOPMENT_PLAN.md#gateway-confirmations) holds the status across projects.

## 1. The seven confirmations

These are the integration questions from section 4.5 of the [kickoff analysis](ANALYSIS_AND_KICKOFF.md). **"Implemented" means that it works and is tested locally. Every row still needs a check on the target deployment.**

| ID | Question | Status |
|---|---|---|
| GW-C1 | How do sign-in and sessions work? | Implemented |
| GW-C2 | Which roles does the session carry? | Implemented |
| GW-C3 | Which tenants and sites may the person use? | Implemented |
| GW-C4 | How are cookies and origins handled? | Implemented; confirm the public origin and secure cookies |
| GW-C5 | How are errors reported? | Implemented |
| GW-C6 | Can operators chat through A2A? | **Open**; no code exists |
| GW-C7 | Does the console match the Engine's schema? | The copy matches v0.8; confirm the deployed schema |

None of these gives access to contact details in Marketing.

A confirmation closes only with evidence from the owning service. The Workbench cannot close one by itself.

### GW-C1: sign-in and sessions

- `src/server/identity.ts` calls `login`, `loginWithMfa`, `refreshToken`, `logout`, `me` and `activeTenants`.
- `src/server/session.ts` seals the tokens in the `wb_session` cookie with AES-256-GCM. It refreshes them within 60 seconds of expiry.
- `/sign-out` ends the session at Identity as well as in the browser.
- `src/middleware.ts` sends a page request without the cookie to `/sign-in`, with a return path limited to this site. Any other request gets 401. It checks only that the cookie exists; the server opens it later.

### GW-C2: roles

`IdentityGatewayClient.readPrincipalClaims` reads `me` and returns the account ID with one capability per role code, such as `cap:platform:super_admin`. If Identity refuses, the scope is reported as awaiting confirmation. If Identity does not answer, it is an ordinary failure.

No Marketing contact permission is defined, so contact details stay hidden.

### GW-C3: tenants and sites

`IdentityGatewayClient.listMemberships` takes tenants from Identity's `activeTenants` and sites from the Engine's `siteList`, for the selected tenant only. `resolveSessionScope` then uses **the first site in the list**. No membership, no site and a failed read are separate outcomes.

### GW-C4: cookies and origins

Only the server sets `wb_session` and `wb_mfa`, and browser code cannot read them. The browser never calls Identity or the Engine; every such request comes from `src/server/`.

### GW-C5: errors

`LiveEngineReadTransport` sends each read to `WMS_ENGINE_URL` with the session token and the tenant's `Part-Id`.

| The Engine answers | The console treats it as |
|---|---|
| An error inside the field's result | That error's code and message |
| A top-level GraphQL error | Code `graphql`, with the Engine's message |
| `null` for the field | Empty |
| A refused HTTP status, a lost connection or an unreadable body | Not available |

`readEngineOperation` in `src/server/engine-read.ts` then maps each code to an availability state. The Engine reports errors inside the result only for changes; a failed read returns a top-level error.

### GW-C6: operator chat

There is no A2A code or API route in the Workbench. The relay rules in section 6 of the [plan](DEVELOPMENT_PLAN.md) are a specification only.

### GW-C7: schema

`src/gql/engine-schema.graphql` is a copy of the Engine's v0.8 schema (`e0736e5`). `src/gql/contract.ts` and `tests/gql-contract.test.ts` check every document against it. Refresh the copy after each schema change.

## 2. Run and check the console

Use Node.js 20.9 or later. [AGENTS.md](../AGENTS.md#set-up-and-test) explains the environment variables.

| Command | What it does |
|---|---|
| `npm run dev` | Runs the console at `http://localhost:3000` |
| `npm run build`, `npm run start` | Builds and serves the production version |
| `npm run typecheck`, `npm run lint` | Checks types and layer rules |
| `npm test` | Runs the tests; 31 live tests skip without a running stack and test account |

| Recorded | Result |
|---|---|
| 2026-12-17 | Type check, lint and build passed. With the live stack configured, all 350 tests passed. |
| 2026-12-24 | Type check passed. 428 tests passed, excluding the live ones. |

### What each route shows

| Route | Shows |
|---|---|
| `/sign-in` | Email and password form. Every refusal reads "Email or password was not accepted." If the service URLs are not set, it names what is missing and sends nothing. |
| `/sign-in/mfa` | One-time code form, only after the first step asks for a code |
| `/scope` | The person's tenants, each with an Open button |
| `/overview` | The selected tenant and a link to change it. Health data is not connected. |
| `/sites`, `/connections`, `/leads` | Live site record and readiness, Marketing mappings, and lead handoffs without contact details |
| `/content` | Live documents and the decision queue. A signed-in person can approve or reject. |
| `/release`, `/locales`, `/measurement`, `/performance`, `/social` | Live Engine records, read-only. A record does not prove that a provider acted. |
| `/admin/tenants`, `/admin/platform-admins` | Tenant and platform administrator management, for platform administrators |
| `/admin/accounts`, `/admin/members` | Account and member management, for both kinds of administrator |
| `/states` | A gallery of the nine availability states with made-up examples |

There is no `/ads` route.

Engine screens show "blocked" when no tenant is chosen or sign-in is not configured, and "not connected" when the tenant has no site.

### Reads and writes

Reads and writes use separate code. A content decision sends the request ID, subject hash and revision, never an approver. If the response is lost, the server reads the request back before it reports a result. See `tests/content-decision.test.ts` and `tests/admin-actions.test.ts`.

## 3. Not delivered

- A Marketing contact inbox
- Assistant setup and activation
- Operator chat
- Live social publishing
- Advertising

The visitor widget and its relay are separate from the Workbench and need their own evidence.
