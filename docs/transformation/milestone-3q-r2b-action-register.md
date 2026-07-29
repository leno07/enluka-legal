# Milestone 3Q-R2B — Final Gate A Action Register

Branch: `feature/enluka-live-ai-assurance-3q-r2b` (from `39d13a5`). Date: 2026-07-31.
Statuses: `NOT_STARTED`, `WAITING_FOR_OWNER`, `IN_PROGRESS`, `EXECUTED`, `VERIFIED`,
`BLOCKED`, `FAILED`, `NOT_APPLICABLE`. No secret values stored.

`ENG` = performable in the engineering environment. `HUMAN/PLATFORM` = requires
console access or cloud provisioning the engineering environment does not have.

| # | Action | Who | Owner | Env | Status | Evidence | Remaining blocker / decision |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Rotate demo Neon password | HUMAN/PLATFORM | Platform owner | demo | WAITING_FOR_OWNER | — | Neon console; update demo env; invalidate old; connectivity check |
| 2 | Rotate production Neon password | HUMAN/PLATFORM | Platform owner | prod | WAITING_FOR_OWNER | — | Neon console; update prod env |
| 3 | Revoke + reissue Vercel deploy token | HUMAN/PLATFORM | Platform owner | Vercel | WAITING_FOR_OWNER | — | Vercel token settings |
| 4 | Reset demo administrator password | HUMAN/PLATFORM | Platform owner | demo | WAITING_FOR_OWNER | — | Auth console |
| 5 | Invalidate sessions / refresh tokens | HUMAN/PLATFORM | Platform owner | demo+prod | WAITING_FOR_OWNER | — | After 1,2,4 |
| 6 | Redis / storage / scanner / AI / sandbox creds | — | — | — | NOT_APPLICABLE | — | None provisioned; no key configured |
| 7 | Repo/history/tree secret scan | ENG | — | repo | VERIFIED | source-control report | CLEAN |
| 8 | Source-control reconciliation analysis | ENG | — | repo | EXECUTED | source-control report | master 17 ahead; branches unpushed |
| 9 | Push master + 3M–3Q branches | HUMAN-authorised | Repo owner (leno07) | GitHub | WAITING_FOR_OWNER | — | Explicit push authorisation; scan CLEAN; no force |
| 10 | Provision dedicated staging | HUMAN/PLATFORM | Platform owner | staging | BLOCKED | staging-health report | No cloud provisioning from eng env |
| 11 | Staging guard (demo+prod endpoint denylist, masked describe) | ENG | — | code | VERIFIED | R1 staging guard + tests | Done in R1; verified |
| 12 | Staging health verification | HUMAN/PLATFORM | Platform owner | staging | BLOCKED | staging-health report | Depends on #10 |
| 13 | Backup + restore rehearsal | HUMAN/PLATFORM | Platform owner | staging | BLOCKED | backup-restore report | Depends on #10 |
| 14 | Migration-history reconciliation plan | ENG | — | — | EXECUTED | migration-reconciliation report | AiTaskType `migrate resolve` plan |
| 15 | Apply 3N–3P migrations to staging | HUMAN/PLATFORM + ENG | Platform owner | staging | BLOCKED | migration-execution report | Depends on #10, #13 |
| 16 | Seeded fictional staging data | HUMAN/PLATFORM + ENG | Platform owner | staging | BLOCKED | final report | Depends on #10, #15 (a DB to seed) |
| 17 | Resolve stale new-shell Playwright tests | ENG | — | code | VERIFIED | e2e green (21/21) | Fixed a real sign-in a11y defect + animation-robust landing + share wait |
| 18 | Nine research pages operate vs persistence (browser) | ENG (code) / HUMAN (populated) | — | code/staging | EXECUTED (code) / BLOCKED (populated) | R2A + this report | Code done; populated flow needs seeded staging |
| 19 | Fake-provider research flow through the browser | ENG (code) / HUMAN (populated) | — | code/staging | EXECUTED (unit/e2e) / BLOCKED (populated) | e2e-flow tests + research.spec | Populated browser flow needs staging DB |
| 20 | Populated device / a11y matrix | HUMAN/PLATFORM | Platform owner | staging | BLOCKED | final report | Needs seeded staging deployment |
| 21 | Staging integration/worker/security suites | HUMAN/PLATFORM | Platform owner | staging | BLOCKED | final report | Self-skip without staging DB |
| 22 | Monitoring provisioned + synthetic-failure tested | HUMAN/PLATFORM | Platform owner | staging | BLOCKED | monitoring report | Depends on #10 |
| 23 | Unit / coverage / lint / type-check / build / e2e | ENG | — | code | VERIFIED | final report | 767 unit; e2e 21/21; build ok |

## Determination

The ENG-controllable Gate A items are now **EXECUTED/VERIFIED** — including the
previously-open Playwright resolution (#17), which fixed a real accessibility defect
and turned the full e2e suite green. Every remaining Gate A item (1–5, 9, 10, 12, 13,
15, 16, 20, 21, 22) is **HUMAN/PLATFORM** and cannot be performed from the engineering
environment. Gate A therefore remains NO-GO pending those owner actions.
