# Milestone 3Q-R1 — Gate A Action Register

Branch: `feature/enluka-live-ai-assurance-3q-r1` (from `88ed37c`). Date: 2026-07-31.

Tracks every Gate A remediation action. Statuses: `NOT_STARTED`,
`WAITING_FOR_OWNER`, `IN_PROGRESS`, `COMPLETED`, `VERIFIED`, `BLOCKED`,
`NOT_APPLICABLE`. No passwords, tokens, connection strings or secret values are
stored anywhere.

## Legend for "who can do it"

- **ENG (automatable)** — code/analysis performable in the engineering environment.
- **HUMAN/PLATFORM** — requires console access or cloud provisioning the engineering
  environment does not have; cannot be performed here.

## Register

| # | Action | Who | Owner | Env | Status | Evidence ref | Blocker / next decision |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Rotate demo PostgreSQL password | HUMAN/PLATFORM | Platform owner | demo | WAITING_FOR_OWNER | — | Neon console; then update demo Vercel env, invalidate old, connectivity check |
| 2 | Rotate production PostgreSQL password | HUMAN/PLATFORM | Platform owner | prod | WAITING_FOR_OWNER | — | Neon console; then update prod Vercel env |
| 3 | Revoke + reissue deployment token | HUMAN/PLATFORM | Platform owner | Vercel | WAITING_FOR_OWNER | — | Vercel token settings |
| 4 | Reset demo administrator password | HUMAN/PLATFORM | Platform owner | demo | WAITING_FOR_OWNER | — | Auth console |
| 5 | Invalidate affected sessions / refresh tokens | HUMAN/PLATFORM | Platform owner | demo+prod | WAITING_FOR_OWNER | — | After 1,2,4 |
| 6 | Redis / storage / scanner / AI / sandbox credentials | HUMAN/PLATFORM | Platform owner | — | NOT_APPLICABLE | — | None provisioned; no key ever configured |
| 7 | Repo + history secret scan | ENG | — | repo | VERIFIED | source-control report | CLEAN (no committed secrets) |
| 8 | Reconcile source control (analysis) | ENG | — | repo | COMPLETED | source-control report | master 17 ahead; branches unpushed |
| 9 | Push master + 3M–3Q branches | HUMAN-authorised | Repo owner (leno07) | GitHub | WAITING_FOR_OWNER | — | Explicit push authorisation required; scan CLEAN, no force-push |
| 10 | Provision dedicated staging (PG/Redis/storage/quarantine/worker/scheduler/web/scanner/logging/monitoring/backups) | HUMAN/PLATFORM | Platform owner | staging | BLOCKED | — | No cloud provisioning access from engineering env |
| 11 | Harden staging guard (demo denylist, masked verification) | ENG | — | code | COMPLETED | staging-health report | Code + tests added |
| 12 | Staging platform health verification | HUMAN/PLATFORM | Platform owner | staging | BLOCKED | staging-health report | Depends on #10 |
| 13 | Backup + restore rehearsal | HUMAN/PLATFORM | Platform owner | staging | BLOCKED | backup-restore report | Depends on #10 |
| 14 | Migration-history reconciliation (analysis + plan) | ENG | — | — | COMPLETED | migration-reconciliation report | AiTaskType enum exception documented |
| 15 | Apply 3N–3P migrations to staging | HUMAN/PLATFORM + ENG | Platform owner | staging | BLOCKED | migration-execution report | Depends on #10, #13 |
| 16 | Complete legal-research persistence integration (API routes) | ENG | — | code | COMPLETED | this milestone | Routes + repository wired; tested |
| 17 | Complete legal-research UI (9 flagged pages) | ENG | — | code | IN_PROGRESS | 3Q-R1 report | Research Home built; remaining pages have view-models/routes ready — deferred code item |
| 18 | Fake-provider end-to-end flow | ENG | — | code | COMPLETED | this milestone | Orchestration + tests |
| 19 | Playwright executed against a deployment | HUMAN/PLATFORM | Platform owner | staging | BLOCKED | 3Q-R1 report | Needs a running staging/test deployment |
| 20 | Staging integration/worker/security suites executed | HUMAN/PLATFORM | Platform owner | staging | BLOCKED | 3Q-R1 report | Suites self-skip without staging DB |
| 21 | Monitoring provisioned + synthetic-failure tested | HUMAN/PLATFORM | Platform owner | staging | BLOCKED | monitoring report | Depends on #10 |
| 22 | Unit tests / coverage / lint / type-check / build | ENG | — | code | COMPLETED | 3Q-R1 report | Green |

## Determination

The ENG-automatable actions (7, 8, 11, 14, 16, 18, 22) are completed in this
milestone; action 17 is partially complete. Actions requiring console access or
cloud provisioning (1–6, 9, 10, 12, 13, 15, 19, 20, 21) are **HUMAN/PLATFORM** and
cannot be performed from the engineering environment — they are named with their
owner. Gate A cannot pass until those are done and evidenced.
