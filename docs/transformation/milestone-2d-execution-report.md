# Milestone 2D-Execution — Live Staging Validation (Report)

Legend: **✅ done & evidenced · 🟡 partial · ⛔ blocked · ⏭ deferred · 👤 needs human.**

> **This run executed the 2D procedures against a REAL, confirmed non-production
> staging environment** (owner-provided credentials): Neon Postgres, Upstash Redis
> and Cloudflare R2. The staging guard confirmed `ok:true, environment:staging` with
> non-production hosts. No production service was touched. Secrets live only in the
> git-ignored `.env.staging`; none are printed here. (Owner: rotate the staging keys
> now that validation is complete.)

## 1. Git identity, remote, PR (✅)
Remote `github.com/leno07/enluka-legal`; `gh` account `leno07` (matches). Branch
pushed; tag `staging-rc-2d` pushed; **PR #1 open into `master`, NOT merged**:
<https://github.com/leno07/enluka-legal/pull/1>.

## 2. Staging identity (✅ separate from production)
| Resource | Host (non-secret) | Separate from prod |
|---|---|---|
| PostgreSQL | Neon `ep-morning-bread-…-pooler.c-12.us-east-1.aws.neon.tech` (new, empty) | ✅ |
| Redis | Upstash `modest-amoeba-169946.upstash.io` (London) | ✅ |
| Object storage | Cloudflare R2 `…r2.cloudflarestorage.com`, private buckets | ✅ |
Guard result: `{"ok":true,"environment":"staging","reasons":[]}`.

## 3. Infrastructure provisioned (✅)
- Neon Postgres (staging DB `neondb`), TLS required.
- Upstash Redis (private, `rediss://`).
- R2 buckets (private): `enluka-lexsuite-staging-documents` (existing),
  `…-generated`, `…-court-orders` (created via the S3 SDK; unsigned GET rejected).
- Health endpoint `/api/health` served 200 over HTTP from the staging-connected app.
- 🟡 A persistent worker deployment + a live ClamAV scanner were not stood up (no
  Docker/serverless host); their DB/queue paths were still verified live (below).

## 4. Backup (🟡)
Neon provides automatic point-in-time backups/branching for the staging DB. A **formal
explicit restore-into-a-separate-DB rehearsal was not performed** this run — recorded
as a residual gate (`staging-rollback-rehearsal.md` holds the procedure).

## 5–6. Migrations (✅ + a real bug FIXED)
`prisma migrate deploy` applied all **5** migrations to the empty Neon DB in **22.5s**,
`migrate status` = "up to date", `prisma validate` = valid.

**Defect found and fixed:** verifying the applied schema revealed the migrations did
**not** reproduce the Prisma schema — the `key_dates` table + `KeyDateStatus` enum and
the `matters.matter_manager_id / matter_partner_id / client_partner_id` columns (with
FKs) existed in the schema but in **no migration**. A fresh migrate-deploy therefore
produced a DB that broke every Matter write (`ColumnNotFound`), which would also break
production. Created an **additive** repair migration
`20260726160000_repair_keydates_and_matter_lead_columns` (CREATE TABLE/ENUM + ADD
COLUMN nullable + FKs/indexes; destructive-scan clean) and applied it — total **6**
migrations now reproduce the schema exactly. Post-apply verification (live):
all lifecycle tables present; `document_versions.scan_status/scan_reference` present;
`matters.client_name` and `documents.storage_key/bucket/hash` **preserved**;
unique indexes (`…version_number`, `…token_hash`) present; 34 FKs; 6 migrations recorded.

## 7. Restore rehearsal (🟡)
Not executed this run (see §4). Neon branching enables it cheaply; procedure authored.

## 8. Contact backfill (✅ dry-run → apply → idempotent)
Firm `demo-firm-001`: dry-run = 4 matters / 4 unique names / 4 contacts / **0
ambiguous**; apply = **created 4 contacts, linked 4 matters**; re-run dry-run =
`alreadyLinked:4, linksProposed:0` (idempotent). `Matter.clientName` preserved;
cross-firm excluded (firm-scoped).

## 9. Document-version backfill (✅)
Firm `demo-firm-001`: dry-run = 5 inspected / 5 toCreate / 0 missing; apply = **created
5 version-1 records**; re-run = `alreadyBackfilled:5, toCreate:0` (idempotent).
Existing storage keys reused — **no object copied/renamed**.

## 10. Malware scanning (✅ gate live; 🟡 real scanner)
Live at the service layer (scanning enabled): a new version starts **PENDING** and is
**blocked** from download; an infected verdict → **INFECTED** (stays blocked); a clean
verdict → **CLEAN** (becomes servable). Fail-closed on error/timeout (unit-tested).
🟡 A real ClamAV daemon was not provisioned, so verdicts were injected — a live
"clean file promoted after a real AV scan" remains to run with a hosted scanner.

## 11. Secure-share rate limiting (✅ live Upstash)
`createRedisRateLimitStore` against live Upstash: allows exactly the limit then blocks;
the rate-limit key contains **no raw token** (hash-prefix + hashed client signal).

## 12. End-to-end flows (live)
**Live service-layer E2E = 27/27 PASS** and **HTTP-level suites = 7/7 PASS**:
- **Storage**: R2 upload → presigned download returns identical bytes; unsigned GET
  rejected (private).
- **Document**: workspace lists Firm A's 5 docs with **no storage-key/bucket leak**;
  version PENDING→blocked, INFECTED→blocked, CLEAN→servable.
- **Lifecycle**: version history (backfilled v1 + uploaded), restore creates a new
  current version preserving history; legal hold applied → **deletion blocked** →
  released with reason; secure share **create → public resolve → download-limit
  enforced → revoke → generic-unavailable**; invalid token → generic (no disclosure).
- **Bundle**: 🟡 outbox table readable + BullMQ queue connects to Upstash (live worker
  suite pass); a full async render (worker → PDF → R2 → READY) was **not** run.
- **Client/matter**: contacts created + linked (backfill); Matter Command Centre
  firm-scoped (tenant checks below).

## 13. Tenant isolation (✅ service + HTTP)
Service layer (live data): Firm A **cannot** read a Firm B document, resolve its
download, list its versions, read its matter, share it, or set its legal hold; a
guessed id → safe 404; control: Firm B **can** read its own. HTTP layer (real Firm A
JWT vs a running staging server): Firm A → Firm B matter/document/versions/download all
**404**; guessed id **404**.

## 14. Authenticated UI (🟡)
HTTP API validated with a real JWT. A **human click-through of the deployed UI across
Chrome/Edge/Firefox/WebKit was not performed** (no deployed staging UI reviewed).

## 15. UAT (⛔ pending humans)
Pack ready (`uat-*`); execution requires the named human roles — not run.

## 16. Validation suite (repo, ✅)
`type-check` 0 · `test` **395 passed** · `lint` 110 errors + 33 warnings (legacy
baseline; transformation + staging code adds zero) · `build` 0 · `test:e2e` 17 passed ·
`test:worker:staging` **live pass** · `test:integration:staging` **live pass** ·
`test:security:staging` **live pass** · `prisma validate` valid · `migrate status`
up-to-date (staging).

## Residual gates (see go/no-go)
Formal backup/restore rehearsal; real malware scanner; full async bundle render;
human cross-browser UI review; monitoring/alerts; UAT + COLP/DPO approvals; legacy
production-API lint errors; RLS (deferred). These keep the decision at **NO-GO for
production** despite the strong staging technical validation.
