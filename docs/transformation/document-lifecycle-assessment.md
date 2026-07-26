# Document Lifecycle Assessment (Milestone 2C2B)

An honest survey of the existing `Document` model and storage behaviour before
adding versioning, retention, legal hold and secure sharing. It records what is
present, what is missing, and which capabilities need specialist approval.

## Existing Document identifiers and storage fields
`Document` (table `documents`) holds: `id` (cuid), `matterId`, `uploadedBy`,
`fileName`, `fileSize`, `mimeType`, `storageKey`, `bucket` (default `documents`),
`category` (`DocumentCategory`), `description`, `pageCount`, `hash` (nullable),
`createdAt`, `updatedAt`. Indexes: `matterId`, `storageKey`. Firm ownership is
**indirect** — through `matter.firmId` (there is no `firmId` column on `documents`).

## Logical documents vs individual files
Today a `Document` row **is** a single file: exactly one `storageKey`/`bucket` pair.
There is no notion of a logical document with multiple versions. A replacement would
today mean overwriting the same key or creating an unrelated new row.

## Existing hashes or checksums
`Document.hash` exists but is **nullable and not populated** by the current upload
paths (`/api/documents/upload-intent` and the legacy matter upload never set it).
So there is no reliable content checksum on existing rows.

## Existing document status values
There is **no** status column on `Document`. The 2C2A workspace surfaces a hard-coded
label `"Uploaded"`; no scan/approval/lifecycle status is stored or inferred.

## Existing archive or deletion behaviour
`DELETE /api/matters/[matterId]/documents/[documentId]` performs a **hard delete**
(`TenantRepository.documents.deleteById` → `deleteMany` on id + `matter.firmId`). It
does **not** remove the storage object, revoke shares (none exist), or preserve any
history. There is no soft-archive for documents. Cascade: deleting a `Matter`
cascades to its `documents` (`onDelete: Cascade`).

## Existing bundle relationships
`BundleDocument` (unique `bundleId+documentId`) links documents into bundles.
`BundleDocument.document` has **no** `onDelete: Cascade`, so a hard document delete
that still has bundle rows would violate the FK — another reason destructive deletion
needs care. Bundles themselves have a separate legacy `ShareLink` (raw-token) model.

## Existing audit records
`AuditLog` (firm + user + action + entityType + entityId + old/new JSON) exists and
is firm-indexed. The `AuditAction` enum already includes `UPLOAD`, `DOWNLOAD`,
`SHARE`, `UPDATE`, `DELETE`, `GENERATE`, etc. 2C2A audits `UPLOAD`, `DOWNLOAD` and
metadata `UPDATE`. **We can reuse the existing enum** for lifecycle events by varying
`entityType` (`DocumentVersion`, `DocumentRetention`, `DocumentShare`) — no enum
migration required.

## Current storage deletion behaviour
`deleteFromS3(bucket, key)` exists in `src/lib/storage.ts` but is **not called** by
the document delete route — objects are currently orphaned on delete, never removed.
There is no lifecycle/retention rule, object-lock or versioning at the bucket level.

## Current signed-link behaviour
Downloads use short-lived presigned GET URLs (300s in 2C2A) with response-header
overrides. The legacy bundle `ShareLink` stores a **raw token** (`token` unique) and
returns a **1-hour** download URL — weaker than what we build here. No document-level
sharing exists.

## Current matter closure behaviour
`Matter.status` supports `CLOSED`/`ARCHIVED`, but closure does **not** currently
touch documents, storage, retention or shares. There is no retention trigger on
closure.

## Current file replacement behaviour
There is **no** supported "replace file" flow. Re-uploading creates a new, unrelated
`Document`. Overwriting a `storageKey` in place is possible in principle but unsafe
(see below) and not exposed.

## Risks of overwriting storage objects
Overwriting an object at an existing key would **destroy the prior file with no
history**, break any in-flight signed URL semantics, and make a checksum/audit trail
meaningless. Therefore version history in this milestone is **key-per-version**: a new
version always writes a **new** deterministic key; existing objects are never moved,
renamed or overwritten.

## Retention and legal-hold gaps
No retention classification, review date, disposition, or legal-hold state exists.
Nothing prevents a hard delete. There is no policy engine and **no approved firm
retention schedule** — so this milestone stores retention *metadata* and *blocks*
destruction under hold, but performs **no automated destruction** and invents **no**
retention periods.

## Secure-sharing gaps
No document-level share exists. The only precedent (bundle `ShareLink`) stores a raw
token and lacks download-count hardening, hashing, or constant-time comparison. We
build a stronger, hash-only, expiry-and-limit-bounded document share instead of
extending the weaker legacy model.

## Migration and backfill implications
- New tables (`document_versions`, `document_retention`, `document_shares`) are
  purely **additive**; existing `documents` rows remain valid with no required change.
- A **backfill** can register each existing `Document`'s current object as
  **version 1** by copying its `storageKey` into a `DocumentVersion` row — **without
  moving the object**. It must be dry-run-by-default, firm-scoped, idempotent
  (skip already-backfilled documents) and must not log names.
- No historical checksum exists, so version-1 `checksum` is left null; comparison
  degrades to metadata-only where checksums are absent.

## Capabilities requiring specialist legal / compliance approval
- **Retention periods / schedules** — must come from an approved firm policy (SRA/GDPR
  aware). This milestone must not invent them.
- **Defensible / automated destruction** — out of scope; requires COLP/DPO sign-off
  and a controlled, audited process.
- **Legal hold semantics** vs statutory obligations — the *reason* and *scope* of a
  hold are legal decisions; the software only enforces "held ⇒ cannot destroy".
- **External sharing of client-confidential material** — the approved channel, consent
  and data-transfer posture are firm/compliance decisions; the link mechanism is
  technical only.

## Design conclusions carried into 2C2B
1. Logical `Document` stays stable; versions are **new rows with new keys**, never
   overwrites.
2. Version numbers are assigned **server-side and transactionally** (unique per
   document).
3. Shares store **only a token hash**; the raw token is shown **once**.
4. Retention is **review-only**; **legal hold blocks destruction** and is enforced
   server-side and unconditionally once a hold record exists.
5. Deletion paths must check hold, revoke active shares, and preserve version history.
6. Reuse the existing RBAC matrix and `AuditLog`; no parallel systems, no enum churn.
