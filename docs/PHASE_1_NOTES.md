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
