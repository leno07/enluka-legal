# Document Workspace — Design (Milestone 2C2A)

## Purpose
A central, tenant-safe place to find, preview, download and upload matter documents, and to see bundle
status — built on the existing `Document`/`Bundle`/`BundleDocument` models and presigned S3 storage. No
schema change.

## Information architecture
Behind `new_app_shell` AND `document_workspace_v2` (both default OFF; OFF preserves existing pages).
- **Central workspace** `/documents` — summary, search + type filter, paginated results, recent bundles,
  upload action.
- **Document detail** `/documents/[documentId]` — metadata, bundle membership, preview/download.
- Matter-filtered deep link: `/documents?matterId=<id>` (from the Matter Command Centre).

## View models
Server-built (`src/lib/document-workspace/`): `build.ts` (`buildDocumentWorkspace`), `detail.ts`
(`buildDocumentDetail` + server-only `resolveDocumentForDownload`), `filters.ts`, `security.ts`,
`types.ts`. APIs build them from the trusted `TenantContext`; client pages only fetch and render. **No
storage key, bucket or hash is ever selected into or returned in a client DTO.**

## Filters
URL params (`query`, `matterId`, `type`, `page`, `pageSize`), validated server-side; `type` is checked
against the `DocumentCategory` allow-list; `firmId` is **never** read from the URL; search is
length-capped and applies to file name / description only (never document contents).

## Matter integration
The Matter Command Centre document section links each document to its detail and offers "View all in
Document Workspace" (matter-filtered) when the flag is on. Bundle-generation controls and the
`async_bundle` flag are unchanged.

## Client integration
Client 360 shows a **document count** across the client's matters and a link to the workspace — **counts
only, no document list** — because per-matter authorisation is not yet enforced (documented limitation).

## Bundle integration
The workspace shows recent bundles with status (DRAFT/GENERATING/READY/FAILED) and the failure message.
No retry API is invented; bundle generation stays behind `async_bundle`, independent of the workspace.
The workspace remains usable when async bundles are disabled.

## Permission model
Capabilities are derived from the **existing RBAC matrix** (`documentCapabilities` → `checkPermission`):
view/upload/download → `PARALEGAL`+; edit metadata → `PARALEGAL`+ (matrix `document.update`); delete →
`SOLICITOR`+; manage bundles → `SOLICITOR`+. No parallel permission system. Capabilities are computed
server-side and surfaced per item; the UI only hides actions — the server always enforces.

## Tenant enforcement
Every document query is firm-scoped through `matter.firmId`; upload verifies matter ownership via the
repository (cross-firm matter → safe 404); metadata update/delete match `id + matter.firmId`; download
resolves the key only for a firm-owned document. Cross-firm ids return a safe 404 with no disclosure.

## Responsive behaviour
Document results are responsive cards (stack on mobile, row on ≥sm); long file names wrap/break;
filters and pagination remain usable on mobile; the bundles panel stacks. No horizontal overflow at
375–1440px; 200% zoom supported. Status is text + badge, never colour alone.

## Accessibility
Headings + landmarks, labelled search/filter groups, labelled upload fields with a file-input help note,
accessible action buttons (not hover-only), focus-trapped upload dialog (shared Dialog), visible focus,
explicit statuses, empty/loading/error states, reduced-motion spinners. Not a formal certification.

## Empty and error states
Loading, empty (no documents), no-results (filtered), safe error (no storage detail), and a partial-data
warning when a source fails. A failed sub-query degrades gracefully rather than blanking the page.

## Deferred advanced capabilities
Versioning, comparison, OCR, AI summaries, email capture, templates/merge, e-signature, legal hold,
retention deletion, portal sharing, malware scanning, per-matter authorisation walls, soft-archive, and
a full matter dropdown filter (deep-link + chip today).
