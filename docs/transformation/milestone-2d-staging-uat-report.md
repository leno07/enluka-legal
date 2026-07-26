# Milestone 2D — Staging Integration, Migration Rehearsal & UAT (Report)

Legend for status: **✅ completed & evidenced · 🟧 configured but not executed ·
⛔ blocked · ⏭ deferred · 👤 requires human approval.**

## 1. Branch and starting commit
`feature/enluka-legal-transformation`, starting at `6766205` (2C2B docs).

## 2. Staging environment identity
Specified as `enluka-lexsuite-staging` (managed cloud recommended; self-hosted
manifest provided). See `staging-environment-inventory.md`. **Not provisioned** on
this machine (no Docker daemon, no cloud credentials).

## 3. Infrastructure provisioned
🟧 None provisioned. Manifests + templates delivered: `.env.staging.example`,
`docker-compose.staging.yml`, `staging-deployment-guide.md`, health endpoint
`/api/health`.

## 4. Services unavailable
⛔ Docker daemon down; no Postgres/Redis/S3/ClamAV; no cloud provider access.
`prisma migrate status` → `P1001` (no reachable DB).

## 5. Migrations applied
🟧 Not applied (blocked). Five migrations pending in order: init → outbox → contact →
lifecycle-controls → **scan-status (new in 2D, additive)**.

## 6. Migration timings
⛔ Not measured (blocked). Expected: metadata-only `ADD COLUMN … DEFAULT` + CREATE
TYPE/TABLE/INDEX; brief locks. See `staging-migration-rehearsal.md`.

## 7. Backup result
🟧 Procedure authored (snapshot before deploy). ⛔ Not executed.

## 8. Restore-rehearsal result
🟧 Plan authored (restore into a separate rehearsal DB). ⛔ Not executed. See
`staging-rollback-rehearsal.md`.

## 9. Contact backfill result
🟧 Tooling ready + now guarded by the staging safety guard (dry-run default,
`--firm-id` required, exit 3 if not confirmed-staging). ⛔ Not run (no DB).

## 10. Document-version backfill result
🟧 Tooling ready + staging-guarded. ⛔ Not run (no DB).

## 11. Malware-scanning result
✅ Provider-neutral scanner implemented (interface, ClamAV-shaped injectable
transport, disabled/unconfigured providers), bounded timeout + retry, **fail-closed**
orchestration, quarantine key, status persistence (`scanVersion`), download **gate**
(blocks non-CLEAN when enabled), and a scan route. Additive schema + migration.
Clean/infected/timeout/error unit-tested. ⛔ Live EICAR scan blocked (no scanner).

## 12. Secure-share rate-limiting result
✅ Fixed-window limiter with injectable store (in-memory + Redis-shaped), privacy-safe
keys (token-hash prefix + hashed client signal, never a raw token), fail-open on
outage; wired into the public share route (429 generic on limit). Unit-tested
(limit/reset/generic/store-error/privacy). 👤 Production must use the Redis store.

## 13. Bundle end-to-end result
🟧 Plumbing verified in code; staging worker suite ready (`test:worker:staging`). ⛔
Live run blocked (no Redis/DB). Idempotency (`processed_events`) + outbox reviewed.

## 14. Document upload end-to-end result
🟧 Full flow implemented incl. quarantine→scan→gate; staging plan authored. ⛔ Live
run blocked (no storage).

## 15. Document lifecycle result
✅ Implemented & unit-tested end-to-end in 2C2B/2D (version, compare, restore,
retention, hold, delete-block, share, revoke, scan gate). ⛔ Live staging run blocked.

## 16. Client and matter flow result
✅ Implemented & unit-tested. ⛔ Live staging walk-through blocked.

## 17. Tenant-isolation result
✅ Application-layer isolation evidenced by unit tests across all lifecycle services;
🟧 API-level staging suite implemented (`test:security:staging`, skips until staging +
firm A/B fixtures). See `staging-security-test-report.md`.

## 18. Permission result
✅ RBAC reused and unit-tested (retention Solicitor+, hold Supervisor+, share
Solicitor+; download/versioning by document perms). 🟧 Live UI permission review pending.

## 19. RLS decision
⏭ **Deferred to milestone 2E-RLS.** Full per-table assessment, roles, migration/Prisma
impact and test strategy delivered (`rls-staging-assessment.md`). No partial RLS added;
no false claim of RLS protection. App-layer isolation remains the enforced control.

## 20. Accessibility result
🟧 Automated checks in existing Playwright (keyboard reachability, no 375px overflow)
pass; manual WCAG 2.2 AA review checklist carried from 2C2A/2C2B. Live cross-browser
a11y sweep pending staging. No certification claimed.

## 21. Browser result
🟧 Chromium (covers Chrome/Edge) exercised by e2e; Firefox/WebKit projects to run in
staging CI with `playwright install`. Not run here.

## 22. Responsive result
✅ 375px no-overflow verified by e2e for landing/sign-in/public-share; component
design verified 375–1440px in prior milestones. 🟧 Full device sweep pending staging.

## 23. Performance result
🟧 Measurement plan + expected query shapes delivered (`staging-performance-report.md`).
⛔ Live timings blocked. No destructive load testing.

## 24. Resilience result
🟧 Fault matrix defined (Redis/storage/scanner down, worker restart, duplicate
delivery, expired URLs/shares). Fail policies implemented & unit-tested (scanner
fail-closed; rate-limiter fail-open; idempotency dedupe). ⛔ Live fault injection blocked.

## 25. Monitoring result
🟧 Signals, log-exclusion rules and staging thresholds defined (security/perf reports
+ health endpoint). ⛔ Not wired to a live sink. Production alerts not configured.

## 26. Tests added
36 new unit tests (environment guard, malware scan, rate limiter, scanVersion,
scan-migration safety) + 3 env-gated staging integration suites (infrastructure,
tenant-isolation, worker).

## 27. Unit-test result
✅ `npm run test` → **395 passed** (359 prior + 36 new), exit 0.

## 28. Integration-test result
🟧 `test:integration:staging` / `test:security:staging` run and **skip with a visible
reason** until a confirmed staging env is supplied (not silent placeholders).

## 29. Worker-test result
🟧 `test:worker:staging` runs and skips (no DB/Redis); exercises outbox + queue when staging is live.

## 30. Coverage
✅ `test:coverage` → Statements 28.82% / Branches 69.63% / Functions 53.84%, exit 0.

## 31. Type-check
✅ exit 0.

## 32. Prisma validation
✅ `prisma validate` valid; `prisma format` no change.

## 33. Migration status
⛔ `prisma migrate status` → `P1001` (no reachable database).

## 34. Lint result
✅ 110 errors + 33 warnings — **baseline unchanged, zero added by 2D**. All 110
errors are pre-transformation legacy debt; transformation surface is clean. See
`lint-baseline-remediation.md`. 👤 Legacy errors in `src/app/api` gate production.

## 35. Build result
✅ `npm run build` compiled successfully, exit 0 (health + scan routes present).

## 36. Playwright result
✅ `npm run test:e2e` → **17 passed**, exit 0.

## 37. Manual-review result
🟧 Performed within environment limits via unit/e2e/component evidence and code
review; live authenticated staging review pending provisioning.

## 38. UAT readiness
✅ UAT pack complete: `uat-plan.md`, `uat-test-cases.md` (34 cases), `uat-sign-off.md`.

## 39. UAT execution status
⛔ Not executed (staging not provisioned). Ready to run.

## 40. Defects
None found in executed unit/e2e scope. Live-flow defects TBD during staging UAT.

## 41. Accepted risks
RLS deferred (app-layer isolation enforced/tested); in-memory rate-limit default for
single-instance (Redis required for prod); malware scanner not live (fail-closed
until provisioned); legacy lint debt outstanding.

## 42. Compliance gates
👤 All in `production-release-gates.md` at **Not started / In review**. No legal, SRA
or GDPR compliance is claimed.

## 43. Pull-request status
🟧 **Prepared, not opened/merged.** PR body authored (`pull-request-staging-rc.md`);
branch validated. Not auto-pushed/opened to avoid triggering external CI/preview
deploys without explicit human confirmation. Command provided for the human to open it.

## 44. Production blockers
Staging not provisioned; migrations/backfills/backups/rollback not executed live;
malware scanner not live; Redis-backed rate limiter required; UAT + sign-off pending;
COLP/DPO policy approvals pending; legacy lint errors in production API paths; RLS
deferred; monitoring not live.

## 45. Recommendation for Milestone 2E
Provision managed staging (Neon + Upstash + private S3 + ClamAV) using the delivered
manifests; execute migration rehearsal + backup/rollback; run both backfills
(dry-run → approved apply); provision the scanner and pass a live EICAR test; back the
rate limiter with Redis; run the staging security/worker suites and full UAT; then a
dedicated **2E-RLS** milestone to add tested row-level security; then human sign-off
and controlled production enablement behind flags.
