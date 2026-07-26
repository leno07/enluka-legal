# Milestone 2C2B — Document Lifecycle (Report)

## 1. Branch and starting commit
Branch `feature/enluka-legal-transformation`, starting at `eebfe2c` (2C2A docs), on top
of `e8286ed` / `d2476c0`.

## 2. Scope completed
Document version history; safe version upload + restoration; metadata + text-based
version comparison (where supported); retention classification + review dates;
legal-hold controls; secure time-limited sharing; download/sharing audit evidence;
Matter Command Centre + Client 360 integration; tests, migration + operating docs.

Not implemented (by design): OCR, AI summaries, automated drafting, email capture,
templates, e-signatures, full client portal messaging, native mobile.

## 3. Files created (highlights)
- Lib: `src/lib/document-lifecycle/{keys,types,backfill,versions,comparison,capabilities,retention,sharing}.ts`
- Validators: `src/lib/validators/document-lifecycle.ts`
- APIs: `src/app/api/documents/[documentId]/versions/**` (list/create, complete,
  restore, `[versionId]/download`, compare), `/retention`, `/legal-hold`, `/shares/**`,
  and public `src/app/api/share/document/[token]/route.ts`
- UI: `src/components/lexsuite/documents/{version-history-panel,retention-panel,share-panel}.tsx`;
  public `src/app/share/document/[token]/{page,public-share-view}.tsx`
- Migration: `prisma/migrations/20260726120000_add_document_lifecycle_controls/migration.sql`
- Backfill: `scripts/backfill-document-versions.ts`
- Docs: this report + 4 design/operating docs + `document-lifecycle-assessment.md`
- Tests: 8 lib + validators + 4 component test files; e2e additions

## 4. Files modified
`prisma/schema.prisma`, `src/lib/feature-flags.ts`, `src/lib/storage.ts` (reused),
`src/app/api/matters/[matterId]/documents/[documentId]/route.ts` (deletion
enforcement), `src/lib/matter-command-centre/{types,build}.ts`,
`src/components/lexsuite/matter/matter-command-centre.tsx`,
`src/lib/client-360/{types,build}.ts`,
`src/components/lexsuite/clients/client-360-view.tsx`,
`src/app/(dashboard)/documents/[documentId]/page.tsx`, `package.json`,
`playwright.config.ts`, `e2e/new-shell.spec.ts`, and updated test fixtures. (24 new
files + 18 modified tracked files, excluding the eight untracked design docs.)

## 5. Feature flags
`document_versioning`, `document_secure_sharing` — both default OFF, client-safe, and
each requiring `new_app_shell` AND `document_workspace_v2` (composed via
`isDocumentVersioningEnabled` / `isDocumentSecureSharingEnabled`). Independently
controllable; never bypass auth/permission/tenancy; unknown flags still fail safe.

## 6. Schema changes
Three additive models — `DocumentVersion`, `DocumentRetention`, `DocumentShare` — plus
enums `DocumentVersionStatus`, `RetentionDisposition`, `DocumentShareStatus`, and
back-relations on `Document`/`User`. All firm-scoped with firm-leading indexes; share
token stored as a unique **hash**; version numbers unique per document. No existing
column changed or removed.

## 7. Migration
`20260726120000_add_document_lifecycle_controls` — CREATE TYPE/TABLE/INDEX + ADD
CONSTRAINT only. Verified free of `DROP TABLE`/`DROP COLUMN`/`TRUNCATE`/standalone
`DELETE`/`UPDATE` (FK `ON DELETE` clauses excepted) by `schema-migration.test.ts`.

## 8. Migration status
Generated **offline** (Postgres unavailable in this environment) and **not applied**.
Not run against production. Validated by `prisma validate` and SQL-safety tests only.

## 9. Backfill tooling
`scripts/backfill-document-versions.ts` (+ pure `backfill.ts`): dry-run default,
mandatory `--firm-id`, bounded batches, idempotent/restartable, reuses the existing
storage key (no object copy), reports missing storage, logs counts only. Tested; not
executed against real data.

## 10. Versioning result
List / upload-new-version / complete / restore / per-version download implemented and
unit-tested (server-side number assignment, concurrency retry, no key exposure,
history-preserving restore, cross-firm 404). Live upload/restore not exercised (no DB/S3).

## 11. Comparison result
Metadata comparison always available; text diff for `text/plain`/`text/markdown` within
a 512KB bound, server-side, escaped, added/removed/unchanged labelled with text.
Unsupported formats show an explicit "unavailable" state. No OCR/AI/external services.

## 12. Retention result
Classification, review date, disposition and review note stored; **no automated
destruction**; "destruction not automated" wording surfaced; policy-missing state
shown. Solicitor+ to edit.

## 13. Legal-hold result
Apply/release require Supervisor+, a reason, and (for release) explicit confirmation;
both audited. Hold blocks logical and physical destruction and external sharing,
enforced server-side and flag-independent.

## 14. Secure-sharing result
256-bit tokens, hash-only storage, raw token shown once, bounded/clamped expiry,
optional download cap enforced transactionally, immediate revocation, generic public
failures, noindex, attachment-only signed URLs, legal-hold blocking. Unit-tested.

## 15. Audit result
New audit events for version upload/activate/restore/download, comparison, retention
change, legal-hold apply/release, share create/revoke, public share download, and
deletion blocked by hold. No content, storage keys, signed URLs or raw tokens logged;
existing audit format preserved.

## 16. Matter integration
Matter Command Centre shows current version, a legal-hold badge per document, and
firm-scoped signal chips (documents on hold / retention reviews due / active shares),
with links into the workspace/version history. No public share URLs exposed.

## 17. Client integration
Client 360 shows a firm-scoped **documents-on-hold** count alongside the existing
document count — counts only, no document list, no share links, no cross-matter
aggregation of restricted content.

## 18. Tenant behaviour
Every lifecycle read/write is firm-scoped (direct `firmId` and/or `matter.firmId`);
cross-firm ids return safe 404s; public share resolution is firm-attributed for audit.

## 19. Permission behaviour
Reuses the existing RBAC matrix + role hierarchy: upload/restore/download by document
permissions; retention by Solicitor+; legal hold by Supervisor+; share create/revoke by
Solicitor+. UI hides controls; the server always enforces.

## 20. Storage behaviour
New object per version; existing objects never moved/overwritten; keys server-generated
and never returned; downloads use short-lived presigned URLs; storage abstraction
unchanged; no bucket made public.

## 21. Security result
Hash-only tokens, constant-time comparison, generic public failures, noindex, forced
attachments, legal-hold enforcement, `.strict()` validators (no mass assignment / no
client version numbers), no secrets in logs.

## 22. Responsive result
Panels stack on mobile; long file names wrap; comparison and tables scroll within their
own containers; public share page verified for no horizontal overflow at 375px (e2e).

## 23. Accessibility result
Labelled controls and form fields, accessible (non-hover) actions, focus-trapped
dialogs with Escape, confirmed destructive actions, status as text + badge (not colour
alone), sr-only diff labels, announced loading/status. WCAG 2.2 AA principles targeted;
no formal certification claimed.

## 24. Tests added
90 new tests: feature-flags (lifecycle flags + composition), keys, backfill, comparison,
versions, retention, sharing, schema/migration safety, validators, and four component
suites (version history, retention, sharing, public share). 2 new Playwright specs.

## 25. Unit-test result
`npm run test` → **359 passed** (269 prior + 90 new), exit 0.

## 26. Coverage
`npm run test:coverage` → Statements 28.05% / Branches 67.99% / Functions 51.35%, exit 0.

## 27. Type-check
`npm run type-check` → exit 0.

## 28. Prisma validation
`npx prisma validate` → valid; `npx prisma format` → no change.

## 29. Lint
`npm run lint` → 110 errors + 33 warnings — **baseline unchanged, zero added**.

## 30. Build
`npm run build` → compiled successfully, exit 0 (all new `/api/documents/**`,
`/api/share/document/[token]` and `/share/document/[token]` routes present).

## 31. Playwright
`npm run test:e2e` → **17 passed** (15 prior + 2 new), exit 0.

## 32. Manual review
Performed within environment limits: flag ON/OFF gating, panel rendering states,
permission-hidden controls, public invalid-token generic state, mobile layout,
comparison-unavailable state — all via unit/component/e2e fixtures.

## 33. Environmental blockers
No local Postgres/Redis/MinIO (Docker down) → migration **not applied**; the live
end-to-end flow (backfill → upload v2 → compare → restore → retention → hold → blocked
delete → share → download → revoke) was **not executed** against real services. Covered
by unit/component tests and safe Playwright checks. No malware scanning.

## 34. Deferred capabilities
Version comparison for binary/office/PDF (beyond metadata), OCR, AI summaries, drafting,
email capture, templates, e-signatures, full client portal, per-version legal hold,
automated retention/destruction, application-level share rate limiting, native mobile.

## 35. Production-readiness gaps
Malware scan/quarantine; encryption at rest; bucket public-access denial;
object-lock/retention; edge rate limiting on the public share route; an approved
retention schedule + COLP/DPO-approved destruction process; secure email delivery for
links; per-matter authorisation walls; migration applied + rehearsed. No SRA/GDPR
compliance claimed.

## 36. Recommendation for Milestone 2D staging and UAT
Provision a staging environment with real Postgres/Redis/MinIO; apply the additive
migration and rehearse rollback; run the backfill in dry-run then apply per firm;
execute the full lifecycle flow end-to-end; add malware scanning and edge rate limiting
before any external sharing is enabled; obtain COLP/DPO sign-off on the retention
schedule and destruction process; then run UAT with real users behind the flags.
