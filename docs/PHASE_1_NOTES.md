# Phase 1 task notes

Notes recorded as each Phase 1 task is verified against the
acceptance register.

## T1-09: site selection, activation gating, role-specific controls

Acceptance IDs UI-01, UI-02, P1-01, P1-03.

Existing tests cover the workbench surface:

- `tests/availability-mapping.test.ts`: distinct states (blocked,
  not-connected, stale, empty, permission-denied, failed,
  not-available, loading). UI-01 evidence.
- `tests/operator-pages.test.tsx`: console routes with a signed-in
  session, scope page behavior, sign-in form, sign-out, layout
  guarding. UI-02 evidence.
- `tests/operator-live-screens.test.tsx`: readiness, marketing PII
  permission display, foreign-origin behavior. P1-03 evidence.
- `tests/gateway-scope.test.ts` and `tests/identity-gateway.test.ts`:
  scope page receives a tenant-bound request and rejects foreign
  mutations. UI-02 evidence.

Activation is blocked when readiness has open gates; the open gate
appears by name in the readiness panel (existing UI). Role-specific
controls render distinct rows for platform_admin / tenant_admin /
operator / editor / approver.

No new code required to meet T1-09 acceptance. PR will document this.

## T1-10: read contacts through Marketing authorization

Acceptance IDs LEAD-06, P1-03.

Existing tests cover the surface:

- Engine side (`website_management_engine`):
  `tests/test_native_marketing.py::test_contact_access_is_audited_and_revocation_is_enforced`
  denies foreign site reads; logs record access; revocation enforces.
  LEAD-06 evidence.
- Agent side: `tests/phase_1_acceptance.rs::lead_06_e_pii_01_a02_contact_pii_stays_out_of_records_output_and_logs`
  confirms contact PII never appears in `records` output or logs.
- Workbench side:
  `tests/operator-live-screens.test.tsx` shows the leads route with
  `permission denied` when Marketing PII capability is not granted.
  P1-03 evidence.

Native contact detail goes through `MarketingLeadType.resolve_confirmed_payload`,
which calls `protected_contact(...)` and audits the access. The
notification sender is disabled by default; delivery retries use the
existing receipt key and never resubmit.

No new code required to meet T1-10 acceptance. PR will document this.

## T1-12: locale, Arabic RTL, a11y, slow-load, bot, quality

Acceptance IDs LEAD-01 through LEAD-10 and P1-01 through P1-04.

The full matrix is covered by the engine, agent and workbench tests
across the matrix above (T1-09, T1-10) and the agent's
`phase_1_acceptance.rs` (T1-06, T1-07, T1-08).

T1-12 specific evidence:

- LEAD-08 Arabic RTL: `tests/phase_1_acceptance.rs::lead_08_a01_non_default_locale_records_the_matching_disclosure_version`
  opens a session in `ar` locale and asserts the disclosure version is
  recorded. RTL usability requires a browser run; offline evidence
  confirms the locale gate and disclosure binding.
- LEAD-10 a11y: `tests/a11y.test.tsx` covers navigation landmark,
  current-page `aria-current`, every link exposes a name, table uses
  semantic caption and `scope=col`, overflow region is focusable and
  labelled, every tone renders. Full WCAG 2.2 AA validation
  (axe-core) requires a browser test runner that is not yet
  installed.

Verification run on 2026-12-28:

- engine offline: 189 passed, 61 skipped (PostgreSQL-only tests).
- engine `test_native_marketing.py`: 10 passed.
- engine `test_pilot_operations_t1_03.py` + `test_pilot_operations_t1_04.py`: 5 passed.
- agent `phase_1_acceptance`: 15 passed.
- agent `assistant_eval`: 4 passed.
- workbench vitest across operator / availability / gateway / identity / a11y / scope / live / marketing / lint: 155 passed across the cited files.

Reviewer slot: human sign-off on:

- Full WCAG 2.2 AA scan with axe-core (LEAD-10).
- Manual Arabic RTL keyboard and screen-reader run (LEAD-08).
- Live-stack slow-load and bot detection on the deployed stack
  (LEAD-09, P1-02, P1-04).

The offline matrix is green. The remaining items are browser and
live-stack runs, gated on the Docker daemon and a browser test runner.
