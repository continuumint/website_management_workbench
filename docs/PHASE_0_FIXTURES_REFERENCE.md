# Phase 0 fixtures reference

This file holds the Phase 0 references that the Workbench fixtures
and tests rely on. The cross-project record at
`website_management_platform/docs/PHASE_0_FIXTURES.md` references
this file.

## Capability guards

The Workbench denies an unknown screen kind before any engine
request. The fixtures are at
`tests/features/capability-guards.test.tsx`. They cover three
denials:

1. A tenant administrator of another tenant sees a permission
   denied page on `/sites` with no site content.
2. A signed-in account with no membership sees a permission denied
   page on `/sites`.
3. The Workbench denies the platform screens and actions for a
   tenant admin before any mutation is sent.

## Phase 0 contract references

| Contract | Source |
|---|---|
| 9 queries / 25 mutations (Identity) | `website_management_identity_engine/schema_snapshot.graphql` |
| 31 queries / 35 mutations (Website Engine) | `website_management_engine/schema_snapshot.graphql` |
| Phase 0 mapping matrix | `website_management_platform/docs/PHASE_0_MAPPING_MATRIX.md` |

## Limitations

The Workbench has no fixture for an unknown feature ID, an
ungranted feature, or a feature dependency. The Phase 0 fixture
set at `website_management_platform/drafts/p0_05_policy_fixtures.json`
names the cases the engine and identity repositories will own
under Phase 1.
