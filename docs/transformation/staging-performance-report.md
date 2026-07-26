# Staging Performance & Resilience Report (Milestone 2D, Parts N & O)

> **Execution status: BLOCKED for live measurement** (no staging infrastructure).
> This defines the bounded, non-destructive measurement plan, the expected
> characteristics from the code, and the resilience matrix to execute on staging.
> No destructive load testing is performed.

## Measurement plan (bounded staging load)
Measure p50/p95 response time and, where available, DB query count for:

| Surface | Method | Expected characteristic |
|---|---|---|
| Landing `/` | static/SSR | fast; no DB |
| Sign-in `/login` | SSR | fast; no DB until submit |
| Dashboard | authed SSR + API | bounded queries; role-gated |
| Work Queue | API | bounded, firm-scoped, paginated |
| Matter Command Centre | `/api/matters/{id}/command-centre` | ~1 matter + a handful of bounded related queries + 3 lifecycle counts |
| Client 360 | `/api/clients/{id}` | bounded set queries, no per-matter N+1 |
| Document Workspace | `/api/documents` | paginated `findMany` + `count`, explicit selects (no content) |
| Document detail | `/api/documents/{id}` | single doc + bundle membership |
| Upload intent | `POST /api/documents/upload-intent` | 1 ownership check + row insert + presign |
| Preview/download auth | `GET …/download` | 1 firm-scoped read + presign (+ scan-status check when enabled) |
| Public share resolution | `GET /api/share/document/{token}` | rate-limit check + 1 hashed lookup + presign |
| Outbox polling | dispatcher | bounded batch by `(published_at, occurred_at)` index |
| Bundle worker | BullMQ | concurrency 1; idempotent via `processed_events` |

## Query-shape notes (from code review)
- Workspace/detail use **explicit selects** — no document content is loaded into
  lists; storage keys are never selected into client DTOs.
- Command Centre adds **3 bounded lifecycle counts** (hold/share/retention) — all
  firm-scoped, indexed on `(firm_id, …)`.
- Public share lookup is a single `findUnique` on the **unique `token_hash`** index.
- Version numbering uses an `aggregate(max)` + unique constraint; retry on race.

## Resilience matrix (Part N) — execute on staging
| Fault injected | Expected behaviour |
|---|---|
| Redis unavailable | Queue producers fail gracefully; bundle stays DRAFT/GENERATING; app remains usable for non-async paths; share rate-limiter **fails open** (documented). |
| Storage unavailable | Upload/preview/download return safe errors; no key leaked; metadata row may orphan (documented cleanup). |
| Scanner unavailable | Scan → ERROR → object **blocked** (fail closed); download returns 409 SCAN_PENDING. |
| Worker restart | In-flight job retried; idempotency prevents duplicate bundles. |
| Duplicate outbox delivery | `processed_events` dedupes; single side effect. |
| Expired signed URL | Download fails; re-request issues a fresh 5-min URL. |
| Expired/limit-reached public share | Generic unavailable; no disclosure. |
| DB connection interruption (where safe) | Requests error safely; health/liveness unaffected; readiness reflects the outage. |

## Bundle / upload / scan timing (to record)
| Metric | Target to record |
|---|---|
| Bundle generation duration | *(record on staging)* |
| Upload + scan duration | *(record; scan adds bounded latency, timeout 30s, ≤1 retry)* |
| Signed-URL latency | *(record)* |
| Worker retry behaviour | bounded; observe backoff |

## Slow-query findings
To be captured via `pg_stat_statements` on staging. None expected from the
transformation surface given the indexes above; record any regressions here.
