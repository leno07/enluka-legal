# Document Workspace — Operating Guide (Milestone 2C2A)

## Required environment variables
| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres (document metadata). |
| `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_REGION` | Object storage (MinIO in dev). |
| `S3_BUCKET_DOCUMENTS` | Document object bucket (default `documents`). |
| `S3_BUCKET_BUNDLES` | Bundle artefact bucket. |
| `FEATURE_NEW_APP_SHELL`, `FEATURE_DOCUMENT_WORKSPACE_V2` | `on` to enable the workspace. |
| `FEATURE_ASYNC_BUNDLE` | Independent — bundle generation. |

## Local storage setup
```bash
docker compose up -d          # Postgres + Redis + MinIO (+ bucket init)
npx prisma migrate deploy     # apply migrations (no new migration in 2C2A)
npm run db:seed               # demo data
FEATURE_NEW_APP_SHELL=on FEATURE_DOCUMENT_WORKSPACE_V2=on npm run dev
```
MinIO console at `:9001` (`lexsuite_minio` / `lexsuite_minio_secret`); the `documents` bucket is created
by the compose `minio-init` step.

## Upload troubleshooting
- **"This file type is not permitted"** — extension/MIME not on the allow-list (executables/active
  content blocked). Use PDF/Office/image/text.
- **"larger than the 100MB limit"** — reduce the file or raise the limit (schema-level; not in 2C2A).
- **Upload could not be completed** — the presigned PUT failed. Check MinIO/S3 is reachable and the
  `Content-Type` matches. A metadata row may exist without an object (see orphan cleanup).
- **403 Forbidden** — the role lacks `document.create`.

## Preview troubleshooting
- Only PDF/plain-text/JPEG/PNG/GIF/WebP preview inline; everything else downloads by design.
- A blank preview usually means the object is missing (failed upload) — check MinIO for the key.

## Download troubleshooting
- **404** — cross-firm or missing document (safe by design; no disclosure).
- **Expired link** — signed URLs last 5 minutes; re-request via the Download action.

## Orphan cleanup approach
The metadata row is created before the object exists, so a failed PUT can orphan a row. Reconcile by
listing `documents` whose `storage_key` has no corresponding S3 object and deleting those rows (a
reviewed maintenance script; not automated in 2C2A). Never delete objects that still have a row.

## Bundle-file handling
Bundle artefacts are written by the 1C async worker to a deterministic key and served via the
tenant-checked bundle routes. The workspace shows bundle status only; it never exposes bundle storage
keys.

## Access-denied investigation
1. Confirm the user is authenticated and in the right firm.
2. Confirm the role's document capability (`documentCapabilities`).
3. A 404 on a known document usually means it belongs to another firm (safe not-found) — verify the
   matter's `firm_id`.

## Safe replay / retry behaviour
Uploads are idempotent at the metadata layer only in the sense that a retry creates a new intent/row;
there is no dedupe on re-upload (a new `Document` is created). Downloads are safe to retry (new signed
URL each time).

## Known environmental blockers
- **No local Postgres/Redis/MinIO** (Docker daemon down in the reported environment) → the real
  upload/download flow and authenticated workspace cannot be exercised live; validated by unit/component
  tests and safe Playwright protection checks instead.
- No malware scanning — files are downloadable immediately; production must add a scan gate.
