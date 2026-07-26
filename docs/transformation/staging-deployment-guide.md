# Staging Deployment Guide (Milestone 2D, Part B)

> **Execution status: MANIFESTS PROVIDED, NOT DEPLOYED** (no Docker/cloud access in
> this environment). This is the exact procedure + verification commands to bring
> up staging. No secrets appear here.

## Option A — managed cloud (recommended)
| Component | Service | Notes |
|---|---|---|
| Web | Vercel project `enluka-lexsuite-staging` | Build `npm run build`; env from Vercel secrets |
| Worker | Small always-on VM/container `…-staging-worker` | `npx tsx worker/index.ts`; persistent (NOT serverless) |
| Postgres | Neon staging branch/db `enluka_lexsuite_staging` | `sslmode=require`; least-privilege role |
| Redis | Upstash private DB | `rediss://`; not publicly exposed |
| Storage | S3 (eu-west-2) private buckets | Block Public Access ON; CORS = staging origin only |
| Scanner | ClamAV container or approved API | See Part G; confirm data-location suitability |

## Option B — self-hosted (reference manifest)
`docker-compose.staging.yml` provides separate `web` and `worker` services, private
Postgres/Redis (localhost-bound), private MinIO buckets (anonymous access set to
`none`), and a ClamAV service. Bring up with a **non-committed** env file:

```bash
cp .env.staging.example .env.staging     # then fill from the secret manager
docker compose --env-file .env.staging -f docker-compose.staging.yml up -d
```

## Verification commands
```bash
# Environment guard must confirm staging (fails closed otherwise):
node -e "const {evaluateStagingGuard}=require('./dist/lib/staging/environment'); console.log(evaluateStagingGuard())"

# Web liveness (no secrets, no DB round-trip):
curl -s https://staging.enlukalexsuite.example/api/health | jq .

# Public share route returns a generic response for an invalid token (never 5xx):
curl -s -o /dev/null -w "%{http_code}\n" https://staging.enlukalexsuite.example/api/share/document/invalid

# Prisma connectivity + migration state (staging DATABASE_URL):
npx prisma migrate status

# Worker: confirm it is running and consuming (host logs), and the outbox is readable:
npm run test:worker:staging       # skips unless ENLUKA_ENVIRONMENT=staging + DB/Redis set
```

## Health & readiness
- **Liveness**: `GET /api/health` — implemented; cheap; reports resolved
  environment + capability presence booleans (no secrets, no DB access).
- **Readiness**: operational probe (inside the trust boundary) should check a
  bounded `SELECT 1`, a Redis `PING`, and an S3 `HeadBucket`. Not exposed publicly.

## Logging / error tracking / backups
- Structured logs to a staging sink; error tracking DSN as a staging secret.
- Logs must exclude document content, client details, tokens, signed URLs and
  storage keys (see `src/lib/audit.ts` conventions — audit records minimal metadata).
- Backups: managed PG automated backups + an on-demand pre-migration snapshot
  (see `staging-migration-rehearsal.md`).

## Least-privilege checklist
- DB role: `CONNECT`, `SELECT/INSERT/UPDATE/DELETE` on app schema only; no DDL for
  the app runtime (migrations run under a separate migration role).
- Storage key: `Get/Put/List` on the four staging buckets only; no bucket policy edit.
- Redis: auth required; private network only.
