# Milestone 3O — Report: UK Sanctions, AML and Electronic Onboarding Implementation

Branch: `feature/enluka-sanctions-onboarding-3o` (from the approved 3N head
`db9cc2a`). Not merged, not deployed. Fixtures only: no live sanctions source, no
live AML/InfoTrack, no real identity data, no executed staging UAT. All live flags
OFF. Report date: 2026-07-30.

This report distinguishes: **completed**, **tested**, **configured but not
executed**, **blocked**, **deferred**, and **requiring human approval**.

## Entry-gate outcome (s.1)

Several hard entry gates were absent or unverifiable in this environment: a
confirmed official UK Sanctions List source; a provisioned staging environment
(PostgreSQL, Redis, private storage); compliance-owner participation; and every
InfoTrack prerequisite. With the user's explicit direction, 3O was implemented as
the **source-agnostic, provider-agnostic machinery behind default-OFF flags, on the
branch, with fixtures** — while the live feed fetch, live InfoTrack and executed
staging UAT are implemented-but-gated or reported as blockers. No live source was
contacted; no real client data was processed.

## Commits on this branch

| Hash | Summary |
| --- | --- |
| `510a432` | feat: add UK sanctions ingestion domain model and offline migration |
| `7265937` | feat: add UK sanctions feed ingestion pipeline (fixtures, live fetch gated) |
| `d1ff6d3` | feat: add screening engine, workflow, monitoring and operational holds |
| `f32a1db` | feat: add onboarding task catalogue and compliance review view model |
| (docs) | docs: Milestone 3O sanctions, onboarding and hold documentation (this set) |

## Completed and tested

- **Domain model** — 10 additive models + 6 enums. Official reference data
  (snapshots/entries/names/addresses/identifiers/regimes/import-runs/diffs) is
  GLOBAL; monitoring subscriptions and operational holds are firm-owned. Preserves
  official Unique IDs, multiple regimes, aliases and non-Latin names, provenance,
  checksum and parser/schema versions. One offline migration
  (`20260730120000_add_sanctions_ingestion`): 10 CREATE TABLE + 6 CREATE TYPE +
  indexes, zero destructive statements. NOT applied to any database.
- **Ingestion pipeline** — deterministic XML and CSV parsers into the shared
  normalised shape; validate content type -> checksum -> parse -> consistency ->
  diff -> STAGE -> separate atomic activation; invalid snapshots REJECTED and never
  activated (last known good retained). Live fetch doubly gated by the
  `uk_sanctions_ingestion` flag and an environment guard (non-production +
  allow-listed HTTPS + guarded redirect/timeout/size/partial-download).
- **Screening engine** — configurable deterministic matching with five-state
  field-level evidence (matched / partially matched / contradictory / missing / not
  applicable); priority score is a signal, never a decision; targets never merged
  by name; matching-config version recorded.
- **Screening workflow** — system status at most POTENTIAL_MATCH (never
  clears/confirms); configurable approved trigger policy; conflict checking stays
  separate.
- **Ongoing monitoring** — new/changed review alerts with duplicate suppression,
  retained prior decisions, and NO silent conversion of a cleared case to a
  confirmed match.
- **Operational holds** — firm-approved (not universal) hold-to-control mapping;
  control evaluation; release gated on human + capability + reason.
- **Onboarding** — client task catalogue and coarse client statuses; the 3N
  leak-proof projection continues to hide sanctions/PEP/conflict/risk/notes/
  escalation from the client.
- **Compliance review view model** — dataset health (stale => degraded), screening
  queue, monitoring alerts, holds and provider health as capability-gated sections.

Test result: **696 tests across 99 files pass** (3N baseline 657/95; 3O adds 39).
Type-check clean. New/changed files lint clean (0 errors, 0 warnings). Production
build succeeds. Prisma valid.

## Configured but not (fully) executed

- **Live feed fetch/activation** — the `UKSanctionsListFeedAdapter` implements a
  guarded live fetch and real offline parse/validate; the live fetch never runs
  here because the guard denies it (flag off / not staging / no confirmed source).
- **Concrete Prisma-backed persistence** — the ingestion, screening, monitoring,
  holds and review layers take domain objects / injected data; wiring them to the
  new tables and to the live matter-opening/funds services is staging work.
- **Finished compliance UI pages** — the view-model layer is complete; finished
  Sanctions Review Studio / monitoring / holds pages are deferred (as in 3M/3N).

## Blocked (reported, not worked around)

- **Live InfoTrack (or any live provider) adapter** — no sandbox documentation or
  prerequisites (s.8). `InfoTrackEcosAdapter` stays a typed placeholder; the blocker
  is reported. No fields or endpoints were invented.
- **Confirmed official UK Sanctions source** — not provided; live ingestion cannot
  be enabled until the source, format, cadence and licence are confirmed.
- **Provisioned staging (PostgreSQL/Redis/storage) + compliance-owner UAT** — not
  available; staging UAT was prepared, not executed.

## Deferred (stop condition)

Production deployment; enabling any live compliance flag; applying the migration;
legal-research integration (a later milestone).

## Requiring human approval / action

- Confirm the official UK sanctions source and provision staging; then enable live
  ingestion behind the flag + guard in staging only.
- Provide InfoTrack prerequisites before any live onboarding provider work.
- Approve any merge, deployment, migration application, or production flag change —
  none performed in 3O.
- Outstanding from earlier milestones: rotate shared secrets; push branches to
  GitHub.

## Staging UAT pack (prepared, s.13)

To be run in the provisioned staging environment with FICTIONAL subjects only, with
compliance-owner sign-off; do not use real clients unless explicitly authorised:

1. Ingest a fixture XML snapshot; confirm STAGED then activate; verify record count
   and checksum.
2. Ingest a malformed / duplicate-ID snapshot; confirm REJECTED and that the prior
   snapshot stays ACTIVE (rollback).
3. Ingest a CSV snapshot; confirm parity with the XML path.
4. Screen a fictional subject with an exact name + matching DOB; confirm
   POTENTIAL_MATCH with field-level evidence.
5. Screen with a contradictory DOB; confirm the contradiction is shown and no
   auto-clear.
6. Record a human decision (false positive / confirmed / escalate) with a reason;
   confirm immutable decision history.
7. Activate a changed snapshot; confirm monitoring raises a CHANGED_CANDIDATE alert
   retaining the prior decision, with duplicate suppression.
8. Apply a SANCTIONS_REVIEW_REQUIRED hold; confirm matter opening and funds receipt
   are blocked; release with a reason; confirm audit.
9. Drive a fictional onboarding case; confirm the client sees only coarse status and
   tasks, never sanctions/PEP/conflict/risk/notes.
10. Verify cross-firm isolation: a second firm cannot see the first firm's
    screenings, decisions, subscriptions or holds.

## Recommendation

Proceed, as a separate authorised milestone, to: confirm the official source and
provision staging; enable live ingestion behind the flag + guard in staging; run the
UAT pack with the compliance owner; and, only once InfoTrack prerequisites exist,
implement the live onboarding adapter. Apply the 3O migration through the controlled
release process before enabling anything.

---

Milestone 3O complete. Stopping for approval before legal research integration and any production compliance rollout.
