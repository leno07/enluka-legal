# Async Bundle Generation — Operating Guide

_Milestone 1C. How the first asynchronous vertical slice runs, is operated, and is recovered._

## 1. Request flow (web / API)
`POST /api/matters/[matterId]/bundles/[bundleId]/generate`
1. Authenticate (`requireAuth`).
2. RBAC — `SOLICITOR`+ required (enforced regardless of any flag).
3. Build the trusted `TenantContext`; firm-scoped read of the bundle (`matter.firmId`).
4. Validate: bundle exists in firm, has documents, is not already `GENERATING`.
5. **Feature flag `async_bundle`:**
   - **OFF (default):** return `503 { code: "ASYNC_BUNDLE_DISABLED" }`. The bundle is **not**
     modified and is **never left stuck** (this replaces the old broken behaviour that set
     `GENERATING` and stopped).
   - **ON:** `requestBundleGeneration` runs a transaction that sets `GENERATING` and records
     `bundle.generation.requested` in the outbox, then returns `202 Accepted`. No file work happens
     in the request.

## 2. Queue flow (dispatcher)
The dispatcher loop in the `worker` process polls unpublished, publishable outbox events and enqueues
`bundle.generation.requested` onto the `bundle-generation` BullMQ queue (`jobId` = outbox id,
attempts 5, exponential backoff), marking `published_at` only after a successful enqueue.

## 3. Worker flow (bundle-generation)
`worker/processors/generate-bundle.ts` → `processBundleGeneration`:
1. Parse/validate the job payload (`eventId`, `firmId`, `aggregateId`).
2. Idempotency pre-check on `processed_events`.
3. Reload the bundle **under the trusted `firmId`** with its documents.
4. Confirm eligibility (exists, not already `READY`, has documents).
5. Download source documents, build the merged PDF (`pdf-lib`), upload to S3 with the **deterministic
   key** `firmId/matterId/bundles/bundleId.pdf`.
6. Finalise in one transaction: write the `processed_events` marker, set the bundle `READY` +
   `storageKey` + `totalPages` + `generatedAt`, and record `bundle.generated`.
7. On any failure: set `FAILED` + a non-sensitive `errorMessage`, record `bundle.generation.failed`,
   and rethrow for a bounded BullMQ retry.

## 4. Required environment variables
| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres (Neon in prod; docker-compose Postgres locally). |
| `REDIS_URL` | BullMQ broker. `rediss://` enables TLS. |
| `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_REGION` | Object storage (MinIO locally). |
| `S3_BUCKET_BUNDLES` | Bundle artefact bucket (default `bundles`). |
| `S3_BUCKET_DOCUMENTS` | Source document bucket. |
| `OUTBOX_DISPATCH_INTERVAL_MS` | Dispatcher poll interval (default 2000). |
| `FEATURE_ASYNC_BUNDLE` | `on` to enable the async path (default off). |

## 5. Local execution
```bash
docker compose up -d          # Postgres + Redis + MinIO (+ bucket init)
npx prisma migrate deploy     # apply migrations incl. add_transactional_outbox
npm run db:seed               # demo data (no real personal data)
FEATURE_ASYNC_BUNDLE=on npm run dev       # web (terminal 1)
npm run dev:worker            # workers + outbox dispatcher (terminal 2)
# or npm run dev:all to run both together
```
Then `POST` the generate endpoint for a bundle that has documents and watch the worker logs.

## 6. Worker-host requirements
BullMQ needs a **long-running process** and cannot run on Vercel serverless. Host the `worker`
(which also runs the dispatcher) on a persistent host (Railway / Fly / Render / a container) with
network access to the same Postgres, Redis and S3. The web tier (Vercel) only writes outbox rows.

## 7. Retry policy
Per job: `attempts: 5`, `backoff: { type: "exponential", delay: 5000 }`. After the final attempt the
job is retained as failed (see retention). The bundle is left `FAILED` with a non-sensitive reason,
so it is never silently stuck.

## 8. Failed-job inspection
Failed jobs are retained (`removeOnFail: 5000`). Inspect via a BullMQ UI (e.g. Bull Board — not
installed here) or `Queue.getFailed()`. The bundle row itself carries `status = FAILED` and
`errorMessage` (a category, never a stack trace or document content). Worker logs are structured JSON
with `eventId`, `firmId`, `attempt`, `failureCategory`, `durationMs`.

## 9. Manual replay
- **Re-run a specific bundle:** the outbox row is the source of truth. Either enqueue a new
  `bundle.generation.requested` (a new POST while `async_bundle` is on) or, operationally, reset the
  outbox row's `published_at = NULL` so the dispatcher re-publishes it. Idempotency (`processed_events`)
  means a genuinely-completed event will be skipped; to force a regenerate, also remove the
  corresponding `processed_events` row.
- **Deterministic key** means replay overwrites the same artefact — no duplicates.

## 10. Safe cancellation
There is no destructive cancel in 1C. To stop a pending generation, remove/again-flag the bundle out
of `GENERATING` via an authorised path and leave the outbox event unpublished, or let it fail and
settle to `FAILED`. A first-class cancel (status + guard) is future work.

## 11. Troubleshooting "stuck in GENERATING"
A bundle can only enter `GENERATING` via the async transaction (flag ON). If it stays there:
1. Check the **worker + dispatcher are running** (logs show "Outbox dispatcher polling…").
2. Check **Redis** connectivity (`REDIS_URL`); an unavailable queue leaves the outbox event unpublished
   (dispatcher logs `queue_unavailable`, `attempts` climbing).
3. Check the **outbox row**: `published_at` NULL ⇒ not yet enqueued (dispatcher/Redis issue);
   published but no `processed_events` ⇒ worker error (see worker logs / failed jobs).
4. Check **S3** access for document download / artefact upload.
5. As a last resort, requeue via the manual replay above. With the async path OFF, no bundle is set to
   `GENERATING` at all, so the legacy stuck-state cannot occur.
