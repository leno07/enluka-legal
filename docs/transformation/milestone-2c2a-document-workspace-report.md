# Milestone 2C2A — Document Workspace Foundation (Report)

Branch: `feature/enluka-legal-transformation`. No schema change. Flags default OFF.

## 1. Scope delivered
A flagged, tenant-safe central Document Workspace built on the existing `Document`,
`Matter`, `Bundle` and `BundleDocument` models and the existing presigned-S3 storage
abstraction. Central list + search/filter/pagination, matter-filtered deep link,
document detail with bundle membership, hardened central upload, safe inline preview
and forced-attachment download, plus Client 360 and Matter Command Centre integration.

## 2. Explicitly out of scope (not implemented)
Version history/comparison, OCR, email capture, templates/merge, e-signature, legal
hold, automated retention deletion, AI summaries, native mobile — all deferred by
design.

## 3. Feature flag
`document_workspace_v2` added to the typed registry (`FEATURE_DOCUMENT_WORKSPACE_V2`,
defaultEnabled false, clientSafe true). Workspace is gated by `new_app_shell` **AND**
`document_workspace_v2`; both OFF leaves every legacy page and route untouched.

## 4. Service layer (`src/lib/document-workspace/`)
- `security.ts` — MIME+extension allow-list, safe-inline set, 100MB cap,
  `safeContentDisposition` (control-char/quote/separator stripping + RFC5987),
  server-side `generateDocumentStorageKey`, `documentCapabilities(role)`.
- `types.ts` — explicit DTOs; **no** `storageKey`/`bucket`/`hash`.
- `filters.ts` — server-side validation of `query`/`matterId`/`type`/`page`/`pageSize`;
  never reads `firmId`; `type` checked against `DocumentCategory`.
- `build.ts` — `buildDocumentWorkspace`: firm-scoped via `matter.firmId`, explicit
  `select`, pagination, summary, bundles, per-item capabilities; graceful `degraded`.
- `detail.ts` — `buildDocumentDetail` (firm-scoped, 404 on miss) and server-only
  `resolveDocumentForDownload` (returns storage key for firm-owned doc only).

## 5. APIs
- `GET /api/documents` — list (DTOs, no storage keys).
- `POST /api/documents/upload-intent` — auth + `document.create` + `.strict()` schema +
  `isAllowedUpload` gate + matter-ownership check; returns `{ documentId, uploadUrl }`
  (15-min presigned PUT), no storage key.
- `GET/PATCH /api/documents/[documentId]` — detail / metadata (category + description).
- `GET /api/documents/[documentId]/download?mode=preview|download` — server-side key
  resolution, safe-inline gate, `safeContentDisposition`, 5-min presigned GET, audited.
- Legacy `POST /api/matters/[matterId]/documents` preserved unchanged.

## 6. UI (flag-gated)
`/documents` (Suspense-wrapped for `useSearchParams`) and `/documents/[documentId]`;
components: `document-card`, `document-workspace-view`, `upload-dialog` (two-step
presigned), `document-detail-view`. Signed URLs opened on demand, never rendered as
permanent links. Nav item promoted `planned → live`; `/documents/*` added to
middleware `protectedPrefixes` + matcher.

## 7. Integration
- **Matter Command Centre** — per-document detail links + "View all in Document
  Workspace" (`/documents?matterId=…`) when the flag is on; bundle controls unchanged.
- **Client 360** — document **count** across the client's matters + workspace link
  (counts only; no cross-matter document list — documented limitation).
- **Bundles** — recent bundles with status + failure message; no invented retry API;
  workspace usable when `async_bundle` is off.

## 8. Tenancy & security
Tenant identity from server `TenantContext` only. Every read/write firm-scoped through
`matter.firmId`; cross-firm ids → safe 404. Upload MIME+extension allow-listed;
storage keys generated server-side and never returned to the browser. Preview inline
only for safe formats, everything else forced to `attachment` /
`application/octet-stream`. Short signed-URL TTLs; buckets never public; no PII logged.
Upload/download/metadata audited.

## 9. Accessibility & responsiveness
Headings/landmarks, labelled controls, accessible (non-hover) actions, focus-trapped
dialog, explicit loading/empty/no-results/error/degraded states, status as text+badge,
responsive cards, no horizontal overflow 375–1440px. Not a formal certification.

## 10. Tests
36 new tests across service (`security`/`filters`/`build`/`detail`), repository, and
component (`document-workspace-view`/`document-detail-view`) suites; integration tests
updated (feature-flags, matter-command-centre, client-360). Playwright: 2 new
auth-protection specs for `/documents` and `/documents/[id]`.

## 11. Validation results (exact)
| Step | Exit | Result |
|---|---|---|
| `npm ci` | 0 | clean (after node-lock retry) |
| `npm run db:generate` | 0 | client generated |
| `npx prisma format` | 0 | no change |
| `npx prisma validate` | 0 | valid |
| `npm run type-check` | 0 | clean |
| `npm run test` | 0 | **269 passed** (233 prior + 36 new) |
| `npm run test:coverage` | 0 | Stmts 23.68% / Branches 68.53% / Funcs 52.67% |
| `npm run lint` | 1 | 110 errors + 33 warnings — **baseline unchanged, zero added** |
| `npm run build` | 0 | compiled; `/documents`, `/documents/[id]`, `/api/documents/*` present |
| `npm run test:e2e` | 0 | **15 passed** (13 prior + 2 new) |

## 12. Schema
No migration. Existing `Document`/`Bundle`/`BundleDocument` models sufficed.

## 13. Environmental blockers (honest)
- No local Postgres/Redis/MinIO (Docker daemon down) → the live upload→store→download
  round trip and authenticated workspace could not be exercised end-to-end; covered by
  unit/component tests and safe Playwright protection checks.
- No malware scanning — production must add a scan/quarantine gate before files become
  downloadable (stated in the upload dialog and security doc).

## 14. Constraints honoured
No `git add .`; the eight untracked design docs untouched and unstaged; no public
buckets; no permanent object URLs; storage abstraction unchanged; no auth bypass; no
RLS; no production deploy/data; no hard-coded tenant ids; no global ESLint disable; no
unrelated lint-debt fixes; transformation-pack reference files unmodified.

## 15. Documentation
`document-system-assessment.md`, `document-workspace-design.md`,
`document-security-and-storage.md`, `document-workspace-operating-guide.md`, and this
report — all under `docs/transformation/`.
