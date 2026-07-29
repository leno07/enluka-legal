# Milestone 3Q — Gate A Report (Release, Persistence and Staging Closure)

Branch: `feature/enluka-live-ai-assurance-3q` (from the verified 3P head `4a3fe41`).
Date: 2026-07-31.

Gate A passes only when EVERY mandatory condition holds (s.12). Several do not.

## Mandatory-condition assessment

| Condition | Result | Evidence |
| --- | --- | --- |
| Secrets rotated or formally blocked from use | **OUTSTANDING** | Repo/history scan CLEAN; prior-session credential rotation is a human action, not evidenced (secret-rotation register) |
| Source control reconciled | **NO** | `master` is 17 commits ahead of `origin/master`; 3M–3Q branches unpushed; push deferred pending explicit human authorisation (reconciliation doc) |
| Staging operational | **NO** | No provisioned staging: staging integration/worker/security tests SKIP (no staging DB/Redis/storage); prior security-closure docs record Redis/object-store never provisioned |
| Backup and restore rehearsed | **NO** | No staging DB and no DB access from this environment; rehearsal impossible |
| Migrations applied successfully | **NO** | 3N/3O/3P offline migrations not applied; cannot apply without a positively-distinguished staging DB (must not substitute demo/production) |
| Persistence complete | **YES** | `src/lib/legal-research/repository.ts` — firm-scoped queries/memos/reviews/requests/entitlements/audit, explicit DTOs, no cross-firm relations; tested |
| Legal-research UI complete | **NO** | Finished flagged pages (Search Authorities, Saved Research, Research Memos, Citation Review, etc.) not built; view-model + workflow layers complete |
| Fake-provider workflows work | **YES** | Governed memo workflow with `DeterministicMemoGenerator`: REVIEW_REQUIRED, no invention, no auto-approval; tested |
| Full unit / coverage / lint / build / e2e checks run | **PARTIAL** | Unit 744 pass; coverage ran (35% stmt / 74% branch / 61% fn); new-file lint 0/0; build succeeds; **e2e did NOT execute** (Playwright webServer could not complete startup in this environment) |
| Tenant isolation passes | **PARTIAL** | Unit-level cross-firm tests pass (entitlement resolution, admin restriction); **DB-level staging isolation tests skipped** (no staging) |
| Role access passes | **YES** | Persona/capability/entitlement unit tests pass |
| Monitoring operational | **NO** | No external APM/log-aggregation provisioned |

## Determination

Multiple mandatory conditions fail — chiefly the absence of a provisioned,
positively-distinguishable non-production staging environment, which cascades into
no backup/restore rehearsal, no migration application, no genuine e2e/staging
integration execution, and no operational monitoring. Secrets remain unrotated and
source control is unreconciled.

**GATE A NO-GO — release closure is incomplete.**

Per s.12 and s.27, live-provider testing (Gate B) is **not begun**, and no
production activation (Gate C) occurs.

## What was completed under Gate A (safe, no-infrastructure work)

- Secret-rotation register, source-control reconciliation and migration inventory
  (accurate; no secret values stored).
- Legal-research persistence (repository) — the 3P-deferred code.
- Governed AI research-memo workflow (fake generator) — the 3P-deferred workflow.
- Full unit suite (744 pass), coverage, new-file lint (0/0), build — all green.
- A fix to the memo language scan so the safe disclaimer "not exhaustive" is not
  mis-flagged.

## Human actions required to reach GATE A GO (later, separate)

1. Provision a non-production staging environment (PostgreSQL, Redis, private +
   quarantine storage, persistent worker, scheduler/outbox, malware scanner,
   logging, error monitoring, backups), set `ENLUKA_ENVIRONMENT=staging` and
   `ALLOW_STAGING_MIGRATIONS=true`, with the production denylist configured.
2. Rehearse backup and restore against staging.
3. Apply the 3N/3O/3P migrations to staging via `prisma migrate deploy`, and
   reconcile the prod `AiTaskType` enum history (`migrate resolve`) in a controlled
   release with a backup.
4. Rotate the prior-session credentials and evidence it in the register.
5. Reconcile and push source control (explicit authorisation).
6. Build the finished flagged research pages; run e2e and staging integration/worker/
   security suites against staging; stand up monitoring.

Only when every mandatory condition holds does Gate A become GO, permitting Gate B
(live-AI and provider assurance) in demo/staging — which itself precedes the
explicit human approvals required for Gate C.
