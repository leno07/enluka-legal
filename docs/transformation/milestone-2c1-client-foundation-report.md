# Milestone 2C1 — Contact Foundation & Client 360: Report

_Branch: `feature/enluka-legal-transformation`. Starting commit: `55f4ab7`._
_Scope: minimal first-class Contact model, optional Matter↔Contact link, tenant-scoped contact
repository + APIs, flagged Client 360, safe backfill tooling. No consent centre, communications,
relationship studio, AML/KYC, portal or native mobile._

## 1. Branch and starting commit
`feature/enluka-legal-transformation`, from `55f4ab7 docs: document Milestone 2B operational UI`.
Pre-flight: 190 tests passed, type-check clean, Prisma valid before changes.

## 2. Scope completed
Assessment (A), `client_360` flag (B), Contact model + optional `Matter.clientId` (C), additive
migration (D), backfill tooling (E), contact repository (F), client APIs (G), Client 360 view models
(H), Clients list + Client 360 pages + create/edit/archive (I/J), matter integration (K), responsive/
a11y patterns (L/M), tests (N), Playwright protection coverage (O), docs (Q).

## 3. Files created
Schema/migration: `prisma/migrations/20260726090000_add_contact_foundation/migration.sql`.
Lib: `validators/contact.ts`, `client-360/{types,build,list}.ts`, `contacts/backfill.ts`.
Script: `scripts/backfill-matter-contacts.ts`. APIs: `api/clients/route.ts`,
`api/clients/[clientId]/route.ts`, `api/clients/[clientId]/archive/route.ts`,
`api/matters/[matterId]/client/route.ts`. Components: `clients/{client-card,clients-list-view,
client-360-view,client-form}.tsx`. Pages: `clients/{page,new/page}.tsx`,
`clients/[clientId]/{page,edit/page}.tsx`. Tests: backfill, contact-repository, contact-migration,
client-360/{build,list}, clients-list-view, client-360-view. Docs: client-data-assessment,
contact-data-model, client-360-design, contact-backfill-guide, this report.

## 4. Files modified
`prisma/schema.prisma`, `src/lib/feature-flags.ts`, `src/lib/tenant-repository.ts`,
`src/components/lexsuite/nav-config.ts` (Clients → live), `src/middleware.ts` (`/clients` protected),
`src/lib/matter-command-centre/{types,build}.ts`, `matter-command-centre.tsx`,
`matter-command-centre-client.tsx`, `package.json` (backfill script), `playwright.config.ts`,
`e2e/new-shell.spec.ts`, `__tests__/…/feature-flags.test.ts`, `…/matter-command-centre.test.tsx`.

## 5. Schema changes
Added `ContactType` enum + `Contact` model + `Firm.contacts` back-relation; added **optional**
`Matter.clientId` + `client Contact?` relation + `@@index([clientId])`. `Matter.clientName` unchanged.

## 6. Migration name
`20260726090000_add_contact_foundation`.

## 7. Migration SQL review
`CREATE TYPE "ContactType"`, `CREATE TABLE "contacts"` (+3 indexes), `ALTER TABLE "matters" ADD COLUMN
"client_id" TEXT` (nullable), `matters_client_id_idx`, and two FKs (matter→contact `ON DELETE SET NULL`,
contact→firm `ON DELETE RESTRICT`). **No DROP/DELETE/TRUNCATE**, no NOT NULL on `client_id`, no change
to `client_name`. Guarded by `contact-migration.test.ts`.

## 8. Migration application status
**Generated offline (via `prisma migrate diff`), NOT applied** — no local Postgres (Docker daemon down).
Apply later with `prisma migrate deploy` against a clearly-identified non-production database.

## 9. Contact fields added
`id, firmId, type, displayName, firstName?, lastName?, organisationName?, email?, phone?, address? (Json),
archivedAt?, createdAt, updatedAt`. All non-identity fields optional; nothing inferred.

## 10. Matter relationship changes
Optional `clientId` + nullable `client` relation. Preferred display = linked Contact `displayName`, else
legacy `clientName`. Linking verifies both matter and contact are in the firm.

## 11. Legacy compatibility
`Matter.clientName` retained and never rewritten; `clientId` optional. Existing matter create/edit,
matter-card, matter list and 2B view models continue to read `clientName`. No legacy caller broken.

## 12. Backfill behaviour
Dry-run by default; explicit `--firm-id` required; one candidate per distinct exact name; ambiguous
(multi-matter) names proposed for review, never auto-linked; unambiguous single-matter names linked in
per-matter transactions; `clientName` never changed; restartable (already-linked skipped); console
output = counts only. **Not run against a database** (no DB); pure logic unit-tested.

## 13. Repository operations
`contacts.{findMany, count, findById, create, updateById, archiveById, listMatters}` and
`linkMatterToContact` — all require `TenantContext`, apply `firmId`, use explicit selects, strip
client `firmId`, and refuse cross-firm access/links.

## 14. APIs added
`GET/POST /api/clients`, `GET/PATCH /api/clients/[clientId]` (+`?view=contact`),
`POST /api/clients/[clientId]/archive`, `POST /api/matters/[matterId]/client`. Auth + RBAC
(`SOLICITOR`+ for mutations), Zod `.strict()` validation (rejects unknown fields / `firmId`), stable
error codes (`FORBIDDEN`, `VALIDATION_ERROR`, `NOT_FOUND`), safe 404 for cross-firm, no PII in audit.

## 15. Clients list result
`/clients` (flag-gated, Suspense) — search + type + active/archived filters (server-side, validated),
responsive client cards, per-client active-matter and attention counts (grouped queries, no N+1),
create action for authorised roles, loading/empty/error states.

## 16. Client 360 result
`/clients/[clientId]` — header, overview (explicit missing-data wording), matters (attention first,
linking to the Command Centre), recent activity (from domain records), data-quality notices, and
edit/archive actions (archive behind a confirmation dialog). Safe not-found for cross-firm.

## 17. Matter integration
Matter Command Centre now shows the linked client's name + a "View Client 360" link (when linked and
`client_360` on), and "Client not linked" wording otherwise. Preferred display uses the linked contact,
falling back to `clientName`.

## 18. Tenant behaviour
Every contact/client query and mutation is firm-scoped via the trusted context; cross-firm reads/updates/
archives affect zero rows; cross-firm matter↔contact linking is refused; cross-firm 404s never disclose
existence. Verified by `contact-repository.test.ts` and the view-model tests.

## 19. Permission behaviour
Reads: any authenticated firm user. Create/update/archive/link: `SOLICITOR`+ (server-enforced; UI hides
otherwise). No financial data exposed.

## 20. Responsive result
Client cards and the 360 grid collapse cleanly to mobile (rail → inline); long names/emails/addresses
wrap. Playwright confirmed no page-level errors on the protected routes; layouts target 375–1440px + 200%
zoom. No confidential free text in URLs (opaque ids only).

## 21. Accessibility result
Breadcrumbs, headings, landmarks, labelled search/filter groups, form error association, radio contact-
type, accessible links, a focus-trapped archive confirmation dialog, visible focus, reduced-motion
spinners. Not a formal certification.

## 22. Tests added
43 (feature-flags +1, backfill 8, contact-repository 7, contact-migration 5, client-360 build 5 +
list 5, clients-list-view 4, client-360-view 5, matter-command-centre +3). Total **233** (was 190).

## 23. Unit-test result — `npm run test`: exit **0**, **233 passed / 233** (35 files, 0 failed).
## 24. Coverage — `npm run test:coverage`: exit **0**. Contact repo, view models, backfill and
components covered by dedicated suites. Whole-repo: Statements 21.76%, Branches 69.13%, Functions 52.38%.
No thresholds lowered.
## 25. Type-check — `npm run type-check`: exit **0** (strict, not weakened).
## 26. Prisma validation — `npx prisma validate`: exit **0**; `prisma format`: exit **0**.
## 27. Lint — `npm run lint`: exit 1, **110 errors + 33 warnings — unchanged baseline, zero added**.
Targeted lint of all new/modified 2C1 files: **0 errors, 0 warnings**.
## 28. Build — `npm run build`: exit **0** (all `/clients` + `/api/clients` routes present; `npm ci`
exit 0 after one transient Windows EBUSY retry).
## 29. Playwright — `npm run test:e2e`: exit **0**, **13 passed** (11 prior + 2 new: Clients list and
Client 360 require authentication with `client_360` on; no page-level errors).

## 30. Manual-review result
Public/unauthenticated protection verified live via Playwright (Clients + Client 360 redirect to sign-in;
no errors). **Authenticated Clients/Client 360 CRUD, forms, archive dialog and matter-linking could not be
exercised live** — they require sign-in and the database is unavailable (Docker daemon down). They are
validated by view-model/repository unit tests and component tests (injected view models). **No production
authentication bypass was added; the migration was not applied; the backfill was not run.**

## 31. Environmental blockers
No local Postgres/Redis (Docker daemon down) → migration unapplied, backfill not run against a DB,
authenticated UI not driven live; recurring Windows EBUSY on `npm ci` (resolves on retry).

## 32. Deferred fields and capabilities
Consent/communications/loyalty/birthday, relationship graph, vulnerability, AML/KYC, portal, duplicate-
merge tooling, per-matter authorisation filtering, `dateOfBirth`/`timeZone`/`preferredLanguage`, and any
financial data on the client.

## 33. Remaining risks
- Migration + backfill unverified against a real database (documented; no DB).
- Backfill deliberately conservative — multi-matter clients need human review to link.
- Client 360 shows all firm matters (no per-user matter authorisation yet).

## 34. Recommendation for Milestone 2C2 (Document Workspace)
Proceed. Stand up a local database first to apply `add_contact_foundation`, dry-run the backfill per
firm, and exercise the authenticated Client 360 flows live. Build the document workspace on the existing
`Document`/`Bundle` models and the 2B/2C1 patterns (server-built firm-scoped view models, flagged UI,
explicit DTOs), reusing the Client 360 seam where documents relate to a client's matters.
