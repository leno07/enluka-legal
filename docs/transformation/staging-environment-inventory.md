# Staging Environment Inventory (Milestone 2D, Part A)

> **Execution status: CONFIGURED, NOT PROVISIONED.** The development machine used
> for this milestone has **no Docker daemon and no cloud credentials**, so a live
> staging environment could not be stood up. This inventory is the *specification*
> to be filled in when staging is provisioned; every value is a placeholder and
> **no secrets are recorded**. Account numbers, keys, tokens, passwords and
> connection strings must be masked here and held only in the secret manager.

## Environment identity
| Field | Value (fill on provisioning) |
|---|---|
| Staging environment name | `enluka-lexsuite-staging` |
| Hosting provider | Recommended: Vercel (web) + Neon (Postgres) + Upstash (Redis) + S3-compatible storage; or self-hosted via `docker-compose.staging.yml` |
| Web host | `enluka-lexsuite-staging` (Vercel project / container `…-staging-web`) |
| Worker host | `enluka-lexsuite-staging-worker` (persistent container / small VM — NOT serverless) |
| Scheduler approach | Persistent worker runs the outbox dispatcher on an interval + BullMQ workers; no serverless cron required for the outbox |
| PostgreSQL provider / db id | Neon (or managed PG); database `enluka_lexsuite_staging`; **`sslmode=require`** |
| Redis provider / db id | Upstash (or managed Redis); private endpoint, TLS (`rediss://`) |
| Object storage / buckets | `…-staging-documents-private`, `…-staging-generated-private`, `…-staging-court-orders-private`, `…-staging-quarantine-private` — **public access blocked** |
| Malware-scanning service | ClamAV service (self-hosted container) or an approved object-scanning API confirmed suitable for confidential legal documents |
| Email / SMS services | Not required for 2D; if used, staging-only sandbox credentials |
| Public application URL | `https://staging.enlukalexsuite.example` |
| Public secure-share URL | `https://staging.enlukalexsuite.example/share/document/<token>` |
| Environment owner | *(assign: technical owner)* |
| Backup owner | *(assign: technical/data owner)* |
| Secret-management method | Platform secret store (Vercel/host env) + `.env.staging` NEVER committed; `.env.staging.example` is the template |
| Log / monitoring destination | Staging log sink + error tracker (Part O) — staging-only |
| Staging data classification | **Synthetic** (fictional firms/users/documents). No real client data. |
| Data-retention arrangement | Staging data is disposable; wiped on teardown; backups retained per rehearsal only |
| **Not production?** | **Confirmed by design.** Enforced in code by the staging guard (`ENLUKA_ENVIRONMENT=staging` + `ALLOW_STAGING_MIGRATIONS=true` + production-marker denylist). |

## Environment guard (implemented)
`src/lib/staging/environment.ts` fails closed. A staging-only operation runs only when:
1. `ENLUKA_ENVIRONMENT === "staging"` (never inferred from `NODE_ENV`),
2. `ALLOW_STAGING_MIGRATIONS` is truthy, and
3. no configured DB/Redis/storage host matches a production marker
   (`prod`/`production`/`live` + any `PRODUCTION_HOST_DENYLIST` fragments).

Both backfill scripts call `assertStagingSafe()` before any write (exit code 3 on
refusal). Unit tests: `__tests__/unit/lib/staging/environment.test.ts`.

## Separation guarantees (required at provisioning)
- Web and worker are **separate runtime processes**; the worker is **persistent**.
- Redis is **not publicly exposed**; Postgres requires **encrypted connections**.
- Object storage **public access is blocked**; CORS allows only the staging app
  origin(s) needed for signed uploads.
- Credentials use **least privilege** (no superuser DB role, scoped storage keys).
- Logs must never contain document content, client details, tokens or storage keys.
- Secrets are never committed; `.env.staging` is git-ignored (template only committed).

## Feature-flag staging strategy (Part S)
Enable gradually, smoke-testing each before the next:
`new_app_shell → matter_pulse → work_queue_v2 → matter_command_centre → client_360
→ document_workspace_v2 → document_versioning → async_bundle → document_secure_sharing`.
Keep OFF (not implemented/tested): `deadline_intelligence`, `relationship_studio`,
`private_matter_ai`, `mobile_api_v1`. Record the flag state for every UAT run.
