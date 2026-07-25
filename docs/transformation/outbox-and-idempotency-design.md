# Transactional Outbox & Idempotency — Design

_Milestone 1C. Covers `OutboxEvent`, `ProcessedEvent`, `recordOutboxEvent`, `dispatchOutboxBatch`
and `runOnce`._

## 1. Problem being solved
Before 1C, moving work off the request path risked the classic dual-write problem: if we wrote a
domain change to Postgres and then published to BullMQ, a crash between the two would either lose the
job (committed row, no job) or create a phantom job (published, then DB rolled back). The transactional
outbox removes that race: the domain change **and** the intent-to-publish are written in one Postgres
transaction; a separate dispatcher publishes to BullMQ afterwards, at-least-once. Consumers are made
idempotent so at-least-once delivery is safe.

## 2. Transaction boundary
`recordOutboxEvent(tx, input)` writes an `outbox_events` row **using the caller's existing Prisma
transaction**. It never opens its own transaction and never touches BullMQ. Example (bundle request):
```
db.$transaction(tx => {
  tx.bundle.updateMany({ where: { id, matter: { firmId } }, data: { status: "GENERATING" } })
  recordOutboxEvent(tx, { firmId, aggregateType: "Bundle", aggregateId: id,
                          eventType: "bundle.generation.requested", payload: {...} })
})
```
If either write fails, the whole transaction rolls back — no status change and no orphaned event
(verified by `bundle-service.test.ts`).

## 3. Event lifecycle
```
domain tx commits  →  outbox_events row (published_at = NULL)
        ↓ (dispatcher poll)
enqueue to BullMQ (jobId = outbox id)  →  set published_at, attempts++
        ↓ (worker)
runOnce(consumer, eventId=outbox id) → material work → processed_events row
        ↓
terminal event recorded (bundle.generated / bundle.generation.failed, published_at stays NULL — record-only)
```

## 4. Dispatcher design
`dispatchOutboxBatch` (in `src/lib/outbox-dispatcher.ts`) is a **polling batch** hosted inside the
existing `worker` process (a `setInterval` in `worker/index.ts`, default 2000ms, overridable via
`OUTBOX_DISPATCH_INTERVAL_MS`). It:
1. Selects `publishedAt = NULL` events **whose `eventType` is in `EVENT_QUEUE_MAP`** (bounded `take`,
   oldest first) — so unrelated/terminal events are never published and never re-scanned.
2. Enqueues each to its mapped queue with `jobId = outbox id` and `DEFAULT_JOB_OPTIONS`
   (attempts 5, exponential backoff 5s, retention).
3. Marks `publishedAt` **only after** a successful enqueue.
4. On failure (or unavailable queue) increments `attempts` and leaves `publishedAt = NULL` → retried
   next tick. Safe to run repeatedly; never loses events.

**Why this shape:** it fits the current two-process architecture (`web` + `worker`) with no new
service, no microservice, and nothing that requires Vercel to host a persistent worker. The web tier
only writes outbox rows; the worker tier (which already exists) both dispatches and consumes.

## 5. Idempotency design
`runOnce({ db, consumer, eventId, work })` (in `src/lib/idempotency.ts`) uses `processed_events`
(composite PK `consumer + event_id`), **marker-first inside a transaction**:
1. Pre-check `findUnique` — already processed ⇒ skip.
2. In a transaction: `create` the `(consumer, eventId)` marker, then run `work(tx)`.
3. If `work` throws, the transaction rolls back and **no marker persists** (retryable).
4. A concurrent duplicate that reserves first causes our insert to raise a unique violation (`P2002`),
   which we treat as "already processed" (skipped).

Business idempotency uses the **outbox event id**, not the BullMQ job id. Different consumers may
process the same event (distinct composite keys). Covered by `idempotency.test.ts` (first, duplicate,
failed-not-marked, different-consumer, concurrent).

## 6. Failure and retry behaviour
- **Dispatcher:** enqueue failure ⇒ `attempts++`, event stays unpublished, retried next tick.
- **Worker:** `processBundleGeneration` sets the bundle `FAILED` with a non-sensitive `errorMessage`,
  records `bundle.generation.failed`, and rethrows so BullMQ retries with bounded exponential backoff
  (5 attempts). A deterministic artefact key means retries overwrite rather than duplicate.

## 7. Data-retention considerations
- `outbox_events` grows unbounded unless pruned. Recommendation (future): periodically delete rows
  with `published_at` older than N days; keep terminal record-only events longer if a subscriber is
  added. `processed_events` similarly prunable once the corresponding outbox rows are retired.
- BullMQ retention is configured per job: `removeOnComplete: 1000`, `removeOnFail: 5000` (failed jobs
  kept for inspection).

## 8. Tenant-handling rules
- Tenant-owned events **must** carry `firmId`; `recordOutboxEvent` rejects a tenant event without one.
- `firmId` may be null only for genuinely global events (`GLOBAL_EVENT_TYPES`, empty today).
- The worker reloads the aggregate **under the event's `firmId`**, so a wrong/cross-firm id matches no
  row and is handled safely (no cross-tenant access) — verified by `bundle-service.test.ts`.

## 9. Security considerations
- Payloads must be JSON-serialisable and **must not** contain secrets, tokens or document bodies —
  only identifiers and small metadata. `recordOutboxEvent` validates serialisability.
- Dispatcher and worker logs are structured and contain **no** document content, tokens, credentials
  or AI prompts.
- Feature flags never gate these safety mechanisms; tenant scoping is always enforced.

## 10. Known limitations
- The dispatcher is a single polling loop in one worker process; horizontal scaling of the dispatcher
  would need a locking/claim strategy (e.g. `SELECT ... FOR UPDATE SKIP LOCKED`) — not needed at
  current scale.
- No automatic outbox pruning yet (manual/scheduled later).
- Marker-first holds a short transaction during `work`; for external I/O (S3) the bundle worker does
  the upload **outside** the finalisation transaction and relies on a deterministic key for dedupe.
- The migration is generated but **not applied** in this environment (no local Postgres) — see the
  operating guide and milestone report.

## 11. Future event types
Deliberately minimal today (`bundle.generation.requested/generated/failed`). Future milestones may add
`deadline.due-soon`, `communication.queued/delivered`, `invoice.issued`, etc. — each added to the
catalogue in `src/lib/events.ts`, mapped in `EVENT_QUEUE_MAP` only if it drives a queue job.
