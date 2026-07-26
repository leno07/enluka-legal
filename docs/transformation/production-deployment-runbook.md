# Production Deployment Runbook — Flags-OFF Release

**Authorised path:** deploy the transformation code to production with **all
transformation feature flags OFF**, so production behaves exactly as today. Feature
enablement is a **separate, later, gated** step. No feature is switched on in this
release.

> Decision of record: the owner authorised a **flags-OFF** production go-live. Full
> feature enablement remains **NO-GO** until: a real malware scanner, monitoring/
> alerts, UAT sign-off, and COLP/DPO compliance approvals are in place (see
> `production-go-no-go.md`).

## Why flags-OFF is safe
- Every transformation capability is gated by a flag that **defaults OFF**
  (`new_app_shell`, `document_workspace_v2`, `document_versioning`,
  `document_secure_sharing`, `matter_command_centre`, `client_360`, `work_queue_v2`,
  `matter_pulse`, `async_bundle`). With them unset in production, the new routes
  return 404 and the legacy app renders unchanged.
- The public share route and document lifecycle routes are flag-gated → not reachable,
  so the **absent malware scanner is irrelevant** in this release (no upload/download
  path is exposed).
- The migrations are **additive** (new tables/columns + the drift repair). The
  flags-OFF code does not query the new tables.

## Pre-flight (required before touching production)
1. Confirm **no** `FEATURE_*` env vars are set to on in the production environment
   (all OFF/unset). Confirm `MALWARE_SCANNING_ENABLED` is unset/off.
2. Confirm the production `DATABASE_URL` is the real production database (and that this
   is intended).
3. **Back up** the production database (managed snapshot / `pg_dump`); record the
   snapshot id + timestamp.
4. Run `npx prisma migrate status` against production and **read it carefully**:
   - If production was created from these migrations, it will show the pending set.
   - If production was created via `db push`/manually and already contains
     `key_dates`/matter-lead columns, the drift-repair migration may conflict — in
     that case **baseline** it with `prisma migrate resolve --applied <migration>`
     rather than re-creating existing objects. Do NOT force-create over existing data.
   - Investigate any unexplained drift before proceeding. Never `migrate reset` /
     `db push --force-reset` on production.

## Deploy sequence
1. **Merge** the release branch into `master` (done via PR #1).
2. **Apply migrations** to production (additive):
   ```bash
   # with the production DATABASE_URL in the environment:
   npx prisma migrate status
   npx prisma migrate deploy
   npx prisma migrate status   # confirm "up to date"
   ```
   (Applying before or after the code deploy is safe — the migrations are additive and
   the flags-OFF code doesn't reference the new tables.)
3. **Deploy `master`** to the production host (Vercel) with flags OFF. The build
   (`prisma generate && next build`) does **not** auto-migrate.
4. **Smoke test** production: `/` loads, `/login` works, existing dashboard/matters
   behave as before, `/api/health` returns 200. Confirm `/documents`, `/clients`,
   `/work` (flagged) still redirect/404 as expected (flags OFF).

## After this release (separate gated steps — do NOT do now)
Enable features gradually **only after**:
- A real malware scanner (ClamAV/approved API) is provisioned and a live EICAR
  clean-promotion test passes.
- Monitoring + alerts are live; incident playbooks approved.
- UAT executed and signed off (`uat-sign-off.md`).
- COLP/DPO approvals recorded (`production-release-gates.md`).
Then flip flags in the Part-S order, smoke-testing each stage.

## Rollback
- Feature rollback is a **flag flip** (already OFF).
- Code rollback: redeploy the previous production build.
- The additive migrations need no rollback; if required, restore the pre-deploy
  snapshot into a separate database (see `staging-rollback-rehearsal.md`).

## What I can and cannot do from here
I do **not** have the production `DATABASE_URL` or production deploy credentials, and I
must not connect to production data/storage without them. To execute steps 2–4 I need
the owner to either provide production access or run these commands. The merge (step 1)
is done.
