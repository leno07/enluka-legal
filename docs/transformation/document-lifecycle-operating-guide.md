# Document Lifecycle — Operating Guide (Milestone 2C2B)

## Required environment variables
| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres (document + lifecycle metadata). |
| `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_REGION` | Object storage (MinIO in dev). |
| `S3_BUCKET_DOCUMENTS` | Document + version object bucket (default `documents`). |
| `FEATURE_NEW_APP_SHELL`, `FEATURE_DOCUMENT_WORKSPACE_V2` | Parents — required for lifecycle UI. |
| `FEATURE_DOCUMENT_VERSIONING` | `on` to enable version history / restore / comparison / retention. |
| `FEATURE_DOCUMENT_SECURE_SHARING` | `on` to enable secure sharing. |
| `DOCUMENT_SHARE_MAX_EXPIRY_DAYS` | Optional max share expiry (default 30, cap 90). |

Versioning and secure sharing each require **both** parents plus their own flag, and
are independently controllable. All default OFF; OFF preserves the 2C2A experience.

## Migration procedure
```bash
docker compose up -d          # Postgres + Redis + MinIO
npx prisma migrate deploy     # applies 20260726120000_add_document_lifecycle_controls
```
The migration is **additive only** (three new tables + enums + indexes; no change to
existing `documents` columns). Do **not** run against production. If Postgres is
unavailable, the SQL is generated offline and validated by `schema-migration.test.ts`;
it must not be reported as applied.

## Backfill procedure
Register each existing document's current object as version 1 (no object is moved):
```bash
npm run backfill:document-versions -- --dry-run --firm-id=<id> [--limit=N] [--report=path]
npm run backfill:document-versions -- --apply   --firm-id=<id>   # dev only
```
Dry-run is default; `--firm-id` is mandatory; already-backfilled documents are skipped
(restartable/idempotent); documents missing a storage key are reported, not backfilled.
Console output is counts only (no names); the report holds ids only.

## Version-upload troubleshooting
- **"This file type is not permitted"** — extension/MIME not on the allow-list.
- **"larger than the 100MB limit"** — reduce the file.
- **Version not appearing** — the two-phase flow needs the `complete` call after the
  PUT; if the PUT failed, the version stays QUARANTINED and is not promoted.
- **Duplicate version numbers** — impossible: numbers are assigned transactionally with
  a unique constraint and retried on a race.

## Restore troubleshooting
- Restore creates a **new** current version; the old versions remain in history.
- A 404 means the target version is not owned by your firm or was deleted.

## Share troubleshooting
- **Link shows "unavailable"** — expired, revoked, download-limit reached, document
  deleted, or the document is under legal hold. The message is deliberately generic.
- **"cannot be shared" (409)** — the document is under legal hold.
- **Lost the link** — it cannot be recovered (only the hash is stored); create a new
  share and revoke the old one.

## Revocation
Revoke from the sharing panel (Solicitor+). Revocation is immediate and audited; the
link then returns the generic unavailable response. Deleting a document revokes all its
active shares first.

## Hold investigation
1. Check the retention panel for the hold state, reason, actor and timestamp.
2. A blocked deletion is audited as `deletion_blocked_legal_hold` (entity `Document`).
3. Hold apply/release are audited as `DocumentLegalHold` events.

## Audit investigation
Query `audit_logs` by `entityType` (`DocumentVersion`, `DocumentRetention`,
`DocumentLegalHold`, `DocumentShare`, `DocumentComparison`, `Document`) and `entityId`.
No document content, storage keys, signed URLs or raw tokens are ever recorded.

## Storage-cleanup restrictions
Versions reference distinct objects; **never** delete an object that still has a
version row. Legal hold blocks all destruction. Orphan reconciliation (metadata rows
without objects, or objects without rows) remains a reviewed maintenance task, never
automated. No lifecycle/purge job exists.

## Incident response
- **Leaked link** → revoke the share (immediate) and, if warranted, apply a legal hold.
- **Suspected token brute force** → tokens are 256-bit; add edge rate-limiting; review
  `public_share_download` audit rows by share id.
- **Wrongful deletion attempt on held document** → confirm the 409 + audit entry; the
  document and its object are intact.

## Production-readiness gates
Malware scanning/quarantine before any download; server-side encryption at rest;
bucket policies denying public access; object-lock/retention where legally required;
application-level rate limiting on the public share route; an approved retention
schedule and a controlled, COLP/DPO-approved destruction process; secure email
delivery for share links; per-matter authorisation walls. **No SRA/GDPR compliance is
claimed by this milestone.**
