# Document Versioning — Design (Milestone 2C2B)

## Logical document vs version
A `Document` row is the **logical document** and stays stable (its id never changes;
bundle links and matter scoping are preserved). Each `DocumentVersion` is one stored
file for that document. The logical document always points at the **current** object
(its `storageKey`/`bucket`/`fileName`/`mimeType`/`fileSize`/`hash` are updated to the
active version) so the 2C2A workspace and download continue to serve the current file
unchanged when versioning is off.

## Storage-key strategy
Every version writes a **new, server-generated** key
(`{firmId}/{matterId}/{documentId}/v{n}-{timestamp}{ext}`). Existing objects are
**never moved, renamed or overwritten** — a replacement is always a new object. Keys
are never derived from a client path (traversal-safe) and never returned to the
browser (explicit DTOs omit `storageKey`/`bucket`/`checksum`; downloads resolve the
key server-side only).

## Version numbering
Numbers are assigned **server-side and transactionally** as `max(versionNumber)+1`,
with a DB `@@unique([documentId, versionNumber])`. Two racing uploads cannot share a
number: the loser hits a unique violation (`P2002`) and retries with the next number.
A client can never submit a version number — the upload-intent schema has no such
field.

## Upload lifecycle
Two-phase, mirroring 2C2A's presigned flow:
1. `POST /versions` → assigns the number, creates the version as **QUARANTINED**,
   returns a 15-minute presigned PUT (no storage key). The browser PUTs the bytes.
2. `POST /versions/complete` → promotes the version to **ACTIVE**, marks the previous
   ACTIVE as **SUPERSEDED**, and repoints the logical document. QUARANTINED reflects
   the "not yet the active file / not scanned" posture.

## Restoration
`POST /versions/restore` creates a **new** current version that references the chosen
prior version's stored object, supersedes the previous active version, and repoints
the document. History is **never erased** — restoring v1 over v3 produces v4 (a copy
of v1's object reference) with the note "Restored from v1". Every restoration is
audited.

## Comparison capabilities
- **Metadata** comparison is available for **all** versions (version, filename, format,
  size, upload date, uploader, and a checksum match/differ signal when both checksums
  exist).
- **Text** comparison (LCS line diff) is offered **only** for `text/plain` and
  `text/markdown`, within a 512KB-per-side bound, computed server-side. Rendered lines
  are inert text (React escapes them; no `dangerouslySetInnerHTML`, no active HTML).
  Added/removed/unchanged is conveyed with text labels, not colour alone.

## Unsupported formats
PDF and office formats show **"Comparison unavailable for this file type"**. There is
**no OCR, no AI summarisation, and no upload of documents to external services**.

## Tenant and permission controls
Every read/write is firm-scoped through `matter.firmId`; a cross-firm id returns a
safe 404. Capabilities come from the existing RBAC matrix: upload-version →
`document.create` (Paralegal+); restore → `document.update` (Paralegal+); download →
`document.read`. The versioning endpoints are additionally gated by the composed flag
(`new_app_shell` AND `document_workspace_v2` AND `document_versioning`); the flag gates
capability only and never weakens auth/permission/tenancy.

## Audit behaviour
`UPLOAD` (DocumentVersion), version activation and restoration (`UPDATE`
DocumentVersion), version `DOWNLOAD`, and comparison (`GENERATE` DocumentComparison)
are audited with firm + user + entity + minimal metadata. Document content, storage
keys and signed URLs are never logged.
