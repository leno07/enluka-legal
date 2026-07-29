# Milestone 3N — Report: Compliance Workspace and Provider Architecture

Branch: `feature/enluka-compliance-architecture-3n` (from the approved 3M branch
head `8054ac4`). Not merged, not deployed. No live sanctions/AML/InfoTrack
connection; no real identity documents; production compliance flags OFF; live
production AI remains controlled (fake). Report date: 2026-07-29.

This report distinguishes: **completed**, **tested**, **configured but not
executed**, **blocked**, **deferred**, and **requiring human approval**.

## Commits on this branch

| Hash | Summary |
| --- | --- |
| `90aee54` | feat: add Enluka compliance workspace foundation (persona, 6 flags, entitlement gate) |
| `48583f0` | feat: add additive compliance domain model and offline migration |
| `a91f63c` | feat: add sanctions review and matching architecture |
| `e1596b0` | feat: add provider-neutral onboarding contracts |
| `57fdcf8` | feat: add compliance overview workspace view model |
| (docs) | docs: Milestone 3N compliance architecture (this set) |

## Completed and tested

- **Compliance Officer persona** — the 3M `COMPLIANCE_OFFICER_READY` placeholder is
  now a fully-implemented `COMPLIANCE_OFFICER` persona with granular compliance
  capabilities. Entitlement (`buildComplianceWorkspaceContext`) is a secondary
  workspace derived only from the trusted role; it returns null for System
  Administrators and ordinary roles. Material compliance capabilities are on the
  admin-exclusion list.
- **Feature flags** — 6 new default-OFF flags with parent gating; every
  live-provider flag stays OFF and is not client-safe.
- **Domain model** — 11 additive firm-scoped models + 12 enums; append-only
  decisions; no provider secrets; no raw identity documents. One offline migration
  (`20260729120000_add_compliance_domain`): 12 CREATE TYPE + 11 CREATE TABLE +
  indexes, zero destructive statements. NOT applied to any database.
- **Sanctions architecture** — provider-neutral source contract with
  provenance/integrity metadata; deterministic fixture adapter (fictional data);
  UK feed adapter defined for XML/CSV but throwing until 3O; pure matching engine
  (matching/contradictory/MISSING fields; similarity is a signal, never a decision;
  never merges by name); screening policy where the system/AI never clears or
  confirms; capability-gated Sanctions Review Studio view model.
- **Onboarding architecture** — provider-neutral contract; fake provider with real
  HMAC-SHA256 webhook verification (rejects forgery/missing/tamper; surfaces an
  eventId for replay rejection); InfoTrack adapter defined with prerequisites but
  not implemented; workflow stages and coarse client-facing statuses; leak-proof
  client-safe onboarding projection.
- **Compliance overview view model** — capability-gated sections with explicit
  availability states.

Test result: **657 tests across 95 files pass** (3M baseline was 614/90; 3N adds
43 tests). Type-check clean. New/changed files lint clean (0 errors, 0 warnings).
Production build succeeds. Prisma valid.

## Configured but not (fully) executed

- **Compliance workspace UI pages/routes** — the view-model, matching, policy,
  contract and projection layers are complete and tested; finished Next.js pages
  for Overview, Sanctions Review Studio, Onboarding and the deeper areas (PEP,
  identity, source of funds, monitoring, incidents, provider health, policies,
  audit) are scaffolded via navigation + view models but not delivered as finished
  routes in this milestone. Nothing is enabled (flags default OFF).
- **Concrete Prisma-backed data sources** — the compliance overview and sanctions
  view models take injected data-source interfaces; the concrete firm-scoped Prisma
  providers are specified but not all implemented here. No route depends on them.
- **Compliance audit wiring** — the domain records immutable decisions and the
  threat model defines safe audit metadata; wiring each compliance action to the
  existing audit service at the route layer is part of the UI follow-up.

## Deferred (by design / stop condition)

- Consuming the live UK Sanctions List; live sanctions screening/monitoring.
- Connecting InfoTrack; live AML/PEP/identity/source-of-funds provider calls.
- Processing real identity documents; making production compliance decisions.
- Enabling any live compliance flag in production.
- Applying the compliance migration to demo or production.
- `test:coverage` and `test:e2e` were not executed as separate gates this session
  (Playwright needs a running app; coverage not separately run). Unit/integration/
  component suites all pass.

## Requiring human approval / action

- Approve any merge, deployment, production migration application, or production
  flag enablement — none performed in 3N.
- Rotate the shared secrets carried over from earlier sessions (still outstanding
  from the 3M security-closure doc).
- Decide whether to push `master` / these branches to the GitHub remote.

## Security controls summary

Trusted role-derived entitlement (no browser-supplied persona); System
Administrators excluded from compliance; firm-scoped models with scalar references;
append-only decisions; snapshot provenance + checksum integrity; matching evidence
not a percentage; system/AI never clears or confirms; HMAC webhook verification
with replay id; leak-proof client projection; no provider secrets or raw identity
documents stored; safe audit metadata. Full analysis: `compliance-threat-model.md`.

## Live-integration status

Fixtures only. No live sanctions source, AML/PEP provider, InfoTrack, or identity
capture is connected. All live-provider flags are OFF and not client-safe.

## Responsive and accessibility

The 3N deliverables are predominantly server-side architecture and view models;
they reuse the 3M shared components and shell (text-based statuses, labelled
regions, accessible Sheet). Device-matrix and screen-reader passes for the finished
compliance pages are part of the UI follow-up.

## Recommendation for 3O

Proceed to **live UK sanctions, AML and electronic onboarding implementation** as a
separate authorised milestone: implement `UKSanctionsListFeedAdapter` against the
confirmed official XML/CSV source and cadence behind `uk_sanctions_screening`;
build the finished compliance pages and concrete Prisma data sources; and, only
after the documented InfoTrack prerequisites are met, implement the eCOS adapter
behind `infotrack_ecos_integration`. Apply the 3N migration through the controlled
release process before enabling any of it.

---

Milestone 3N complete. Stopping for approval before live UK sanctions, AML and electronic onboarding implementation.
