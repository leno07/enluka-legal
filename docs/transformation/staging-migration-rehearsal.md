# Staging Migration Rehearsal (Milestone 2D, Part C)

> **Execution status: BLOCKED (no reachable database).** `npx prisma migrate status`
> in this environment returns **`P1001: Can't reach database server at
> localhost:5432`**. Migrations are therefore **NOT applied**. Below is the exact,
> reviewed rehearsal procedure with the verified expected outcome (from the schema
> and the additive migration SQL), to be executed against a real staging database.

## Pending migrations (in order)
```
20260218194716_init
20260725120000_add_transactional_outbox
20260726090000_add_contact_foundation
20260726120000_add_document_lifecycle_controls   # 2C2B — versions/retention/shares
20260726150000_add_document_scan_status           # 2D   — scan_status/reference/scanned_at
```

## Pre-flight (must all pass before applying)
1. Confirm staging: `evaluateStagingGuard()` returns `{ ok: true }`.
2. Confirm the DB host is NOT production (guard denylist).
3. Create a backup snapshot (managed PG: on-demand snapshot; self-hosted:
   `pg_dump`). Record id + timestamp below (no credentials).
4. `npx prisma migrate status` — record the drift/pending list.
5. Re-review each pending migration SQL (done — see below).
6. Confirm **no destructive statements** (asserted by
   `__tests__/unit/lib/document-lifecycle/schema-migration.test.ts`).

## Commands (staging only)
```bash
npx prisma migrate status
# backup FIRST (managed snapshot or pg_dump) …
npx prisma migrate deploy
npx prisma validate
npx prisma generate
```
**Never** `prisma migrate reset` / `prisma db push --force-reset`. Never generate a
new production migration from staging drift.

## Expected new objects (verified from schema + SQL)
**`add_document_lifecycle_controls`** — additive:
- Enums: `DocumentVersionStatus`, `RetentionDisposition`, `DocumentShareStatus`.
- Tables: `document_versions`, `document_retention`, `document_shares`.
- Indexes (firm-leading): `document_versions(firm_id, document_id, created_at)`,
  `document_versions(document_id, status)`, `document_versions(document_id,
  version_number)` UNIQUE; `document_retention(document_id)` UNIQUE,
  `(firm_id, review_at)`, `(firm_id, legal_hold)`; `document_shares(token_hash)`
  UNIQUE, `(firm_id, document_id, status)`, `(expires_at, status)`.
- Foreign keys to `documents` (ON DELETE CASCADE) and `users`.

**`add_document_scan_status`** — additive:
- Enum `DocumentScanStatus`.
- `document_versions` ADD COLUMN `scan_status` (NOT NULL DEFAULT `'SKIPPED'`),
  `scan_reference` (nullable), `scanned_at` (nullable).

## Lock / execution risk
All statements are `CREATE TYPE` / `CREATE TABLE` / `CREATE INDEX` / `ADD
CONSTRAINT` / `ADD COLUMN … DEFAULT`. On PostgreSQL, `ADD COLUMN` with a constant
default is a metadata-only change (no full-table rewrite). Expected locks are
brief; execution is fast on staging-sized data. No data backfill runs inside the
migration.

## Application compatibility during deploy
The new tables/columns are **additive**; the running application (pre-deploy) does
not reference them, and post-deploy code treats `scan_status` default `SKIPPED` as
"not gated". Deployment order: **migrate → deploy app** is safe (backward
compatible). Rolling back the app while the columns exist is also safe.

## Post-apply verification (record results)
- [ ] Tables exist: `document_versions`, `document_retention`, `document_shares`.
- [ ] Columns exist: `document_versions.scan_status/scan_reference/scanned_at`.
- [ ] Indexes + FKs present (query `pg_indexes` / `information_schema`).
- [ ] `Matter.client_name` still present and populated.
- [ ] `documents.storage_key/bucket/hash` still present.
- [ ] Nullable compatibility fields remain nullable (`documents.hash`,
      `document_versions.checksum`, `…scanned_at`).
- [ ] `_prisma_migrations` history is clean (all 5 applied, no failed rows).
- [ ] App can read existing records (smoke: list matters/documents).
- [ ] Worker can read `outbox_events` (`npm run test:worker:staging`).

## Recorded results (fill on execution)
| Step | Command | Result | Duration | Anomalies |
|---|---|---|---|---|
| Backup | *(snapshot id)* | | | |
| Status | `prisma migrate status` | | | |
| Deploy | `prisma migrate deploy` | | | |
| Validate | `prisma validate` | | | |
| Verify tables/indexes | SQL | | | |
