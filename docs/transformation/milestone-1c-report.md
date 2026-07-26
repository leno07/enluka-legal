# Milestone 1C — Tenant Completion, Transactional Outbox & Async Bundle Slice: Report

_Branch: `feature/enluka-legal-transformation`. Starting commit: `8670313`._

## 1. Branch and starting commit
`feature/enluka-legal-transformation`, from `8670313 docs: add mobile and tenant readiness
assessments`. Pre-flight: 88 tests passed, type-check clean, Prisma valid before changes.

## 2. Scope completed
Part A (remaining tenant mutations), B (outbox schema + migration), C (transactional outbox), D
(dispatcher), E (idempotency), F (async bundle slice), G (worker monitoring baseline), H (tests), I
(docs). No UI overhaul, native mobile, deadline/communications/relationship work.

## 3. Files created
`src/lib/events.ts`, `outbox.ts`, `idempotency.ts`, `outbox-dispatcher.ts`, `bundle-service.ts`,
`bundle-pdf.ts`; `prisma/migrations/20260725120000_add_transactional_outbox/migration.sql`; tests
`outbox.test.ts`, `idempotency.test.ts`, `outbox-dispatcher.test.ts`, `bundle-service.test.ts`,
`tenant-repository-mutations.test.ts`; docs `outbox-and-idempotency-design.md`,
`async-bundle-operating-guide.md`, `milestone-1c-report.md`.

## 4. Files modified
`prisma/schema.prisma` (+2 models), `src/lib/tenant-repository.ts` (+`updateById` for
matters/directions/keyDates/bundles/notifications), `worker/index.ts` (dispatcher loop),
`worker/processors/generate-bundle.ts` (implemented), and 5 routes: matter PATCH+DELETE, direction
PATCH, key-date PATCH, notification acknowledge, bundle generate.

## 5. Schema changes
Added **only** `OutboxEvent` (`outbox_events`) and `ProcessedEvent` (`processed_events`). No existing
model altered. No client/consent/workflow/approval tables or enums.

## 6. Migration name
`20260725120000_add_transactional_outbox`.

## 7. Generated SQL review
`prisma migrate diff` (schema-to-schema, offline) produced: `CREATE TABLE outbox_events` (PK `id`),
`CREATE TABLE processed_events` (composite PK `consumer, event_id`), and
`CREATE INDEX outbox_events_published_at_occurred_at_idx`. **Two new tables only; no DROP/ALTER of
existing tables; no reset; no backfill required.**

## 8. Tenant mutations migrated
`Matter.update` (PATCH), `Matter` archive (DELETE), `Direction.update`, `KeyDate.update`,
`Notification` acknowledge (`readAt`) — each now uses a firm/user-scoped `updateMany` (matches
id + authenticated `firmId`/`userId`), asserts exactly one row, returns 404 otherwise, and preserves
every existing guard (including the matter owner/assignee authorisation). Client-supplied tenant
fields cannot override scope by construction. Plus `Bundle.update` (via the async slice) and the two
1B deletes remain scoped.

## 9. Remaining tenant gaps
- Firm-member mutations (`firms/[firmId]/members/[userId]` `user.update`, `members` `user.create`) —
  still guarded by a scoped find + `firmId`-param check; migrate to a firm-scoped user repo next.
- `parse-order` `document.create`/`direction.create` — parent not re-verified at create (guarded by a
  prior scoped find); route to `createForMatter` next.
- `CalendarEvent`, `Acknowledgement`, `MatterAssignment`, `BundleDocument` child mutations.
- `EscalationEvent` — still needs a `firmId`/relation schema change (deferred, unchanged in 1C).
- No PostgreSQL RLS yet (later defence-in-depth).

## 10. Events implemented
`bundle.generation.requested` (queue-publishable → `bundle-generation`), `bundle.generated`,
`bundle.generation.failed` (terminal, record-only). Catalogue in `src/lib/events.ts`.

## 11. Outbox dispatcher design
A bounded polling batch (`dispatchOutboxBatch`) hosted **inside the existing worker process**
(`setInterval`, default 2000ms). Selects unpublished, queue-publishable events oldest-first; enqueues
with `jobId = outbox id` + bounded retries/backoff; marks `publishedAt` only after successful enqueue;
increments `attempts` on failure and leaves the event for retry. Fits the two-process (`web`+`worker`)
model with no new service and no Vercel-hosted persistent worker.

## 12. Idempotency design
`runOnce` over `processed_events` (composite PK `consumer + event_id`), marker-first inside a
transaction; work runs in the same transaction, so a failure never leaves a processed marker;
concurrent duplicates collide on the PK (`P2002` → skipped). Business idempotency keys on the outbox
event id, not the BullMQ job id.

## 13. Bundle request flow
Authenticate → RBAC (`SOLICITOR`+) → `TenantContext` → firm-scoped bundle read → validate → **flag
`async_bundle`**: OFF ⇒ `503 ASYNC_BUNDLE_DISABLED` (bundle untouched, never stuck); ON ⇒ transaction
{ set `GENERATING` + record `bundle.generation.requested` } → `202 Accepted`. No synchronous file work.

## 14. Bundle worker behaviour
Parse/validate payload → idempotency pre-check → reload bundle under trusted `firmId` → eligibility →
download docs + build merged PDF (`pdf-lib`) + upload to a **deterministic** S3 key → finalise in one
transaction (marker + `READY`/`storageKey`/`totalPages`/`generatedAt` + `bundle.generated`). On
failure: `FAILED` + non-sensitive `errorMessage` + `bundle.generation.failed`, then rethrow for
bounded exponential-backoff retry. No duplicate artefacts on retry; no confidential content logged.

## 15. Feature-flag behaviour
`async_bundle` gates **only** the async execution path. It never bypasses authentication, RBAC or
tenancy. OFF is safe (feature-disabled response, nothing left stuck). Default OFF.

## 16. Tests added
32 new tests across 5 files: tenant-mutations 5, outbox 5, idempotency 5, dispatcher 6, bundle-service
11. Total suite **120** (was 88).

## 17. Test results — `npm run test`: exit **0**
**120 passed / 120** (15 files, 0 failed, 0 skipped).

## 18. Coverage — `npm run test:coverage`: exit **0**
New modules: `events.ts` 100%, `idempotency.ts` 100%, `outbox.ts` 96%, `outbox-dispatcher.ts` and
`bundle-service.ts` covered by their suites; `bundle-pdf.ts` 0% (thin `pdf-lib` adapter, exercised only
in a real environment). Whole-repo: Statements 8.1%, Branches 67.3%, Functions 43.4% (denominator =
whole app). No thresholds lowered.

## 19. Type-check — `npm run type-check`: exit **0** (strict, not weakened).
## 20. Prisma validation — `npx prisma validate`: exit **0**; `npx prisma format`: exit **0**.

## 21. Migration status
**Generated, NOT applied.** Local Postgres is unavailable (Docker daemon down; ports 5432/6379/9000
closed), so the migration was produced offline via `prisma migrate diff` and placed in the migrations
folder. Apply later with `prisma migrate deploy` against a non-production database. Not applied to any
production or live database.

## 22. Lint result — `npm run lint`: exit 1
**110 errors + 33 warnings — identical to the M0/M1A/M1B baseline. Zero new errors, zero new
warnings.** All new files are lint-clean; the only findings inside modified route files are
**pre-existing** `no-explicit-any` on untouched lines (`catch (error: any)`, `updateData`/`data`
locals), confirmed present in git HEAD and left in place per "do not fix unrelated historical lint
issues." ESLint not disabled; no `src/` ignore added.

## 23. Production build — `npm run build`: exit **0** (`✓ Compiled successfully`, 27/27 pages;
`npm ci` exit 0).

## 24. Playwright — `npm run test:e2e`: exit **0**, 3 passed.

## 25. End-to-end worker flow & deployment limitations
The full runtime chain (API → transaction → outbox → dispatcher → BullMQ → worker → storage → status
→ processed event) **could not be executed locally**: Docker Desktop's daemon is not running and
Postgres (5432), Redis (6379) and MinIO (9000) are all closed. **The full flow is NOT reported as
passing.** Every stage is instead covered by unit/integration tests with mocks that mirror real Prisma
/ queue / storage shapes (transactionality, idempotency, cross-firm safety, failure states). To run
the real flow, bring up docker-compose, `prisma migrate deploy`, set `FEATURE_ASYNC_BUNDLE=on`, and run
`npm run dev:all` (see the operating guide). BullMQ also needs a persistent worker host in production
(not Vercel).

## 26. Risks and deferred work
- **Environmental:** migration unapplied; real e2e unrun (documented above).
- **Deferred tenant:** firm-member + parse-order create mutations, remaining child mutations,
  `EscalationEvent` schema, RLS.
- **Operational:** no automatic outbox pruning; single-instance dispatcher (no claim/lock for
  horizontal scale); no first-class bundle cancel; no Bull Board UI.
- **Bundle scope:** merges PDF sources only (non-PDF ⇒ recorded failure); pagination/index niceties
  are future work.

## 27. Recommendation for Milestone 2A (UI)
Proceed to the UI/UX transformation. The platform foundation is now in place: safety harness (M1A),
tenant boundary + feature flags (M1B), and reliable async infrastructure with a proven vertical slice
(M1C). Before/alongside 2A: (a) apply the outbox migration to a real dev database and run the true
end-to-end bundle flow to validate the runtime; (b) provision a worker host + managed Redis + real S3;
(c) optionally finish the remaining tenant mutation migrations. 2A can safely build the new shell and
"Today"/work-queue behind the `new_app_shell` / `matter_pulse` flags without touching this
infrastructure.

---

### Security posture — explicit separation
- **Fixed this milestone:** 5 more tenant mutations now firm/user-scoped at the mutation; the
  stuck-`GENERATING` bug removed (safe flag-OFF, reliable async path); transactional outbox +
  idempotency prevent dual-write loss and duplicate processing.
- **Remaining gaps:** firm-member/parse-order/child mutations, `EscalationEvent` schema, RLS.
- **Existing tech debt:** 110 pre-existing lint errors (unchanged).
- **Deliberately deferred:** UI, native mobile, deadline/communications/relationship engines.
- **Environmental blockers:** migration application and real end-to-end run (no local services).
