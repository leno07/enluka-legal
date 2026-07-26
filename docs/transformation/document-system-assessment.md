# Document-System Assessment (Milestone 2C2A, Part A)

_A survey of the current document/bundle/storage implementation before building the Document Workspace.
No capability is claimed that is not in the code._

## Current Document model fields
`Document`: `id, matterId, uploadedBy, fileName, fileSize (Int), mimeType, storageKey, bucket
(default "documents"), category (DocumentCategory enum), description?, pageCount?, hash?, createdAt,
updatedAt`. Relations: `matter` (cascade delete), `uploader` (User), `directions[]`, `bundleDocuments[]`.
Indexes: `[matterId]`, `[storageKey]`. **No** `displayName`, `status`, `archivedAt`, `version`,
`retentionUntil`, `legalHold`, `scanStatus`, or `documentType` (beyond `category`).

## Current Bundle and BundleDocument fields
`Bundle`: `id, matterId, createdById, title, description?, status (BundleStatus:
DRAFT/GENERATING/READY/FAILED), storageKey?, totalPages?, generatedAt?, errorMessage?, createdAt,
updatedAt`. `BundleDocument`: `id, bundleId, documentId, section (default "Main"), position, startPage?,
endPage?`, unique `[bundleId, documentId]`. There is **no `CANCELLED`** bundle status in the schema
(only DRAFT/GENERATING/READY/FAILED).

## Matter–document relationships
Documents belong to a `Matter` (`matterId`, cascade delete). There is **no direct client↔document link**
— documents relate to a client only transitively through `Matter.clientId`/`clientName`.

## Existing upload route and flow
`POST /api/matters/[matterId]/documents` (**implemented**): validates `initiateUploadSchema`, verifies
the matter belongs to the firm, generates a **server-side** `storageKey`
(`${firmId}/${matterId}/${timestamp}-${fileName}`), creates the `Document` row, and returns a
**presigned S3 PUT URL** (`generateUploadUrl`, 1h) plus the document id. The browser then PUTs the file
directly to S3. **Two-step, presigned-URL flow** with no server-side completion callback (the row is
created before the object exists → a failed PUT can orphan a metadata row).

## Existing storage abstraction
`src/lib/storage.ts`: `s3Client` (AWS SDK v3, `forcePathStyle`), `generateUploadUrl`,
`generateDownloadUrl` (presigned), `uploadToS3`, `downloadFromS3`, `deleteFromS3`. Path-style S3;
credentials from env.

## Current storage providers
S3-compatible: **MinIO in dev** (`S3_ENDPOINT`), real S3/R2 intended for production. Buckets:
`documents`, `bundles`, `court-orders` (from docker-compose).

## Current download / signed-URL behaviour
`GET /api/matters/[matterId]/documents/[documentId]/download` (**implemented**): verifies the document
via `matter.firmId`, returns a **presigned S3 GET URL** (1h), audits `DOWNLOAD`. The presigned URL
serves the object with its stored `Content-Type`; there is **no `Content-Disposition` control** and **no
preview/inline vs attachment distinction** today.

## Current document permissions
Read/list: any authenticated firm user (`requireAuth`). Upload: `requireAuth` only (**no explicit
role gate** on upload today). Delete: `requireAuth` + firm-scoped (1B-migrated to a scoped `deleteMany`).
No metadata-edit endpoint. No per-matter authorisation ("matter walls") — any firm member can access any
firm matter's documents.

## Current tenant protections
All document reads/mutations are firm-scoped via `matter: { firmId }` (list/download/detail) or a
firm-scoped find. The 1B delete uses a scoped `deleteMany`. No RLS.

## Current audit behaviour
`UPLOAD` and `DOWNLOAD` are audited (with `fileName` in `newValue` — a mild PII-in-audit note). Delete is
firm-scoped but not separately audited in the existing route.

## Current file-size and MIME validation
Size: **100MB max** (`initiateUploadSchema`). MIME: **any string accepted** — **no allow-list** and **no
extension restriction**. The browser-provided `mimeType` is trusted as-is. This is a gap (executable/
active content could be uploaded).

## Current malware-scanning support
**None.** No scan step, no `scanStatus` field, no quarantine. Uploaded files become immediately
downloadable.

## Current bundle-generation integration
`Bundle` + the 1C async worker: `POST …/bundles/[bundleId]/generate` (behind `async_bundle`) records an
outbox event; the worker generates the PDF (pdf-lib), uploads to a deterministic key, sets `READY`/
`FAILED` + `errorMessage`. Failed bundles surface in the 2B Work Queue and Matter Command Centre.

## Existing UI routes and components
`/matters/[matterId]/documents` (**implemented** legacy page) and `/matters/[matterId]/bundles`. There is
**no central `/documents`** page (nav "Documents" is a planned/"Soon" item). Components: legacy matter
document list.

## Existing document metadata
`fileName` (original), `fileSize`, `mimeType`, `category` (enum), `description?`, `pageCount?`, `hash?`,
`uploadedBy`, timestamps. No `displayName` distinct from `fileName`; no `status` field.

## Existing versioning support
**None.** No version field or table; re-uploading creates a new independent `Document`.

## Existing retention or legal-hold support
**None.** No retention/legal-hold fields, tables, or logic.

## Current gaps and security risks
1. **`storageKey` leakage:** `GET /api/matters/[matterId]/documents` returns **full raw `Document`
   records including `storageKey` and `bucket`** — internal object keys exposed to the client.
2. **No MIME/extension allow-list** — trusts the browser MIME; executables not blocked.
3. **No malware scan** — files are downloadable immediately.
4. **No `Content-Disposition` control** — no inline/attachment distinction; header-injection surface via
   file name is unmitigated at the presigned-URL layer.
5. **Orphan risk** — metadata row created before the object exists (failed PUT orphans a row).
6. **No `status`/archive field** — cannot soft-archive; only hard delete.
7. **No per-matter authorisation** — any firm member sees all firm matters' documents.

## Current direct Prisma document call sites (application code)
- `api/matters/[matterId]/documents/route.ts` (GET list — leaks storageKey; POST create/upload-intent).
- `api/matters/[matterId]/documents/[documentId]/route.ts` (GET, DELETE — 1B-scoped).
- `api/matters/[matterId]/documents/[documentId]/download/route.ts` (GET presigned download).
- `api/matters/[matterId]/parse-order/route.ts` (`document.create`/`findFirst`).
- `lib/matter-command-centre/build.ts`, `lib/client-360/build.ts` (read-only counts/recent).

## Implemented vs stubbed vs planned vs missing vs environment-dependent
- **Implemented:** presigned upload-intent, presigned download (audited), firm-scoped list/detail/delete,
  bundle generation (async), category metadata.
- **Stubbed:** none in the document path (bundle worker is implemented as of 1C).
- **Planned (this milestone 2C2A):** central workspace, explicit DTOs (no storageKey), MIME/extension
  allow-list, safe preview vs forced download with sanitised `Content-Disposition`, metadata edit,
  matter/client/bundle integration.
- **Missing / deferred (2C2B+):** versioning, comparison, OCR, AI, email capture, templates,
  e-signature, legal hold, retention deletion, portal sharing, malware scanning, per-matter walls,
  soft-archive.
- **Environment-dependent:** actual upload/download requires a running S3/MinIO + Postgres; unavailable
  in this environment (documented as a blocker).
