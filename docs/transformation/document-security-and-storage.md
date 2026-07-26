# Document Security & Storage (Milestone 2C2A)

## Authentication
Every document API requires a verified session (`requireAuth`; Bearer token → `AuthUser`). Route
protection also covers `/documents/*` in the edge middleware.

## Tenant checks
Tenant identity comes only from the server-built `TenantContext` (never from request data or the URL).
Every document read/write is firm-scoped through `matter.firmId`. A client-submitted `firmId` is rejected
by `.strict()` validators and never applied.

## Matter checks
Upload verifies matter ownership via `TenantRepository.documents.createForMatter` (cross-firm matter →
`TenantScopeError` → safe 404). Metadata update/delete match `id + matter.firmId`. Download resolves the
storage key only for a firm-owned document.

## Upload flow
Central, hardened, presigned two-step flow (`POST /api/documents/upload-intent`):
1. Validate `uploadIntentSchema` (`.strict()`), size ≤ 100MB.
2. Enforce the **MIME + extension allow-list** (`isAllowedUpload`) — the browser MIME alone is not
   trusted; executables/active content (exe/js/html/svg…) are rejected.
3. Verify matter ownership; generate a **server-side** storage key
   (`generateDocumentStorageKey`, never a client path, no traversal).
4. Create the metadata row; return a **short-lived (15 min) presigned PUT URL**. The browser PUTs the
   bytes directly to S3.
The legacy `POST /api/matters/[matterId]/documents` flow is preserved unchanged.

## Storage-key handling
Storage keys are generated server-side and **never returned to the browser** by the new workspace/detail
DTOs (explicit Prisma `select` omits `storageKey`/`bucket`/`hash`). The download route resolves the key
server-side only (`resolveDocumentForDownload`).

## Signed URLs / streaming
Downloads/previews use **short-lived (5 min) presigned GET URLs** with response-header overrides
(`ResponseContentDisposition`, `ResponseContentType`). No permanent public links; no credentials in
query strings beyond the standard signed-URL signature; buckets are never public.

## MIME handling
Preview is inline **only** for safe formats (PDF, plain text, JPEG/PNG/GIF/WebP). Everything else is
forced to `attachment` with `Content-Type: application/octet-stream`. Active content is never served
inline.

## File-name handling
`safeContentDisposition` strips control characters, quotes, backslashes and path separators (prevents
header injection and traversal) and emits both an ASCII fallback `filename=` and an RFC5987
`filename*=UTF-8''…`.

## Logging restrictions
No file names, matter descriptions, client names or document contents are logged. Audit `newValue`
records only non-PII metadata (category, changed field names, download mode).

## Audit behaviour
`UPLOAD`, `DOWNLOAD` and metadata `UPDATE` are audited (firm + user + entity + minimal metadata). Delete
uses the existing firm-scoped route.

## Malware-scanning status
**Not implemented.** Uploaded files are immediately downloadable. The upload dialog states this
explicitly ("Files are not virus-scanned in this environment"). Production must add a scan/quarantine
step before files become downloadable.

## Storage-provider limitations
S3-compatible (MinIO in dev). Path-style addressing; credentials from env. No object-lock, no
server-side encryption configuration, no lifecycle/retention rules are managed here.

## Production hardening requirements
Before production: malware scanning + quarantine; server-side encryption at rest; bucket policies
denying public access; object-lock/retention where legally required; per-matter authorisation walls;
orphan-object reconciliation (metadata rows without objects); short signed-URL TTLs and audit of every
material access; a real virus-scanned upload gate. **No compliance (SRA/GDPR) is claimed by this
milestone.**
