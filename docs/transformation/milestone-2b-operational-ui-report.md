# Milestone 2B — Work Queue & Matter Command Centre: Report

_Branch: `feature/enluka-legal-transformation`. Starting commit: `46f06db`._
_Scope: role-aware Work Queue + redesigned Matter Command Centre, behind `work_queue_v2` /
`matter_command_centre` (both default OFF), with server-side view models and stable legacy fallbacks._

## 1. Branch and starting commit
`feature/enluka-legal-transformation`, from `46f06db docs: document Milestone 2A UI foundation`.
Pre-flight: 154 tests passed, type-check clean, Prisma valid before changes.

## 2. Scope completed
Feature flags (A), Work Queue IA + view model + page/components (B/D), Matter Command Centre + view
model + page/components (C/D), navigation + `/work` route protection (F), responsive + accessibility
patterns (G/H), loading/empty/error states (I), tests (K), Playwright protection coverage (L), docs (N).
No Client 360, Relationship Studio, document comparison, deadline extraction, legal accounting,
workflow authoring or native mobile.

## 3. Files created
Work Queue: `src/lib/work-queue/{types,status,build,filters}.ts`, `src/app/api/work/route.ts`,
`src/app/(dashboard)/work/page.tsx`, `src/components/lexsuite/work-queue/{work-item-card,work-queue-view}.tsx`.
Matter Command Centre: `src/lib/matter-command-centre/{types,build}.ts`,
`src/app/api/matters/[matterId]/command-centre/route.ts`,
`src/components/lexsuite/matter/{matter-command-centre,matter-command-centre-client}.tsx`.
Tests: `work-queue/{status,filters,build}.test.ts`, `matter-command-centre/build.test.ts`,
`work-queue-view.test.tsx`, `matter-command-centre.test.tsx`. Docs: `work-queue-design.md`,
`matter-command-centre-design.md`, `milestone-2b-operational-ui-report.md`.

## 4. Files modified
`src/lib/feature-flags.ts` (+2 flags), `src/components/lexsuite/nav-config.ts` (Work Queue → live),
`src/middleware.ts` (`/work` protection), `src/app/(dashboard)/matters/[matterId]/page.tsx` (Command
Centre gate), `playwright.config.ts` (flag-ON server + flags), `e2e/new-shell.spec.ts`,
`__tests__/unit/lib/feature-flags.test.ts`, `__tests__/unit/proxy-middleware.test.ts`.

## 5. Feature flags added
`work_queue_v2`, `matter_command_centre` — both **default OFF**, client-safe (the browser gates
presentation), independently controllable, and unable to bypass auth/RBAC/tenancy. New presentation
requires `new_app_shell` AND the respective flag; OFF preserves existing routes/behaviour.

## 6. Work Queue routes and components
Route `/work` (client page, Suspense-wrapped for `useSearchParams`, flag-gated with a safe fallback) +
API `GET /api/work`. Components: `WorkQueueView` (heading, view tabs with counts, search + priority
filters, active-filter summary, states) and `WorkItemCard` (responsive, text-based status).

## 7. Work-item types supported
`key-date`, `direction`, `bundle` (failed), `notification` (user's unread). Views: My Work · Due Soon ·
Overdue · Approvals · Exceptions · Completed. _Deferred:_ time/billing tasks, escalation events,
inactivity signals (data not modelled).

## 8. Work Queue data sources
`KeyDate`, `Direction`, `Bundle` (firm-scoped via `matter.firmId`) and `Notification` (user-scoped),
all read server-side in `buildWorkQueue`, bounded (200/source, 100 returned), sorted critical/overdue
first, with partial-data degradation.

## 9. Matter Command Centre routes and components
Existing route `/matters/[matterId]` (gated) + API `GET /api/matters/[matterId]/command-centre`.
Components: `MatterCommandCentre` (header, main column, contextual rail) and
`MatterCommandCentreClient` (fetch + loading/safe-not-found/error).

## 10. Matter data sources
`Matter` (firm-scoped `findFirst`), plus firm-verified `Direction`, `KeyDate`, `Document`, `Bundle`
(bounded 25/10/15). Chronology derived from domain records (not raw audit).

## 11. Matter Pulse result
Reuses the 2A component, independently controlled by `matter_pulse`. Fed from real data (urgency,
next deadline, open tasks, approvals, risk flags); `neutral` client signal (no AI); WIP shown as
restricted/unavailable (no fabricated figure). Command Centre stays usable with the flag OFF.

## 12. Permission behaviour
`canViewFinancials = canSeeFinance(role)` gates the financial section and Pulse WIP. Nav visibility uses
the UI-only `visibleNavFor`; every API route enforces auth server-side. Work Queue user-signals scoped
to the authenticated `userId`.

## 13. Tenant behaviour
All view models require a trusted `TenantContext`; firm filters applied to every tenant-owned query;
`firmId`/`userId` never accepted from params or body. A cross-firm matter returns the safe **404**
(`buildMatterCommandCentre` → null) with no disclosure. Verified by unit tests.

## 14. Responsive results
Card-based Work Queue and a collapsing two-column Command Centre (rail → inline on mobile). Long
references/titles wrap. Playwright confirmed no horizontal overflow at 375/390px on the public
surfaces; the layouts target 375–1440px and 200% zoom.

## 15. Accessibility results
Heading hierarchy, landmarks, skip link (shell), `aria-current` nav/tabs, labelled search + filters,
accessible item action links (`Open <title>`), text-based status, `role=status`/`role=alert` states,
keyboard order (verified live on public pages). Not a formal certification.

## 16. Tests added
36 (feature-flags +2, work-queue status 4, filters 4, build 7, matter-cc build 7, work-queue-view 6,
matter-cc component 6). Total suite **190** (was 154).

## 17. Unit-test result — `npm run test`: exit **0**
**190 passed / 190** (28 files, 0 failed, 0 skipped). (One earlier run showed load-related flakiness on
async component tests under heavy CPU; a clean re-run passed 190/190. Consider bumping vitest timeouts
if CI is resource-constrained.)

## 18. Coverage — `npm run test:coverage`: exit **0**
Work Queue and Matter Command Centre view models are covered by dedicated suites (status/filters/build,
component render). Whole-repo: Statements 19.18%, Branches 68.95%, Functions 52.52%. No thresholds lowered.

## 19. Type-check — `npm run type-check`: exit **0** (strict, not weakened).
## 20. Prisma validation — `npx prisma validate`: exit **0** (schema unchanged; no migration).

## 21. Targeted lint (files created/modified in 2B)
All new view-model libs, API routes, components, tests and e2e specs: **0 errors, 0 warnings**. The only
findings in a materially-modified file are **pre-existing** `no-explicit-any` in
`matters/[matterId]/page.tsx` (untouched lines), left per "do not fix unrelated historical lint issues".

## 22. Full lint baseline — `npm run lint`: exit 1
**110 errors + 33 warnings — identical to the M0–M2A baseline. Zero new errors, zero new warnings.**

## 23. Production build — `npm run build`: exit **0** (`✓ Compiled successfully`; `/work`, `/api/work`,
`/api/matters/[matterId]/command-centre` present; no PrismaClient-in-browser errors; `npm ci` exit 0
after one transient Windows EBUSY retry).

## 24. Playwright — `npm run test:e2e`: exit **0**, **11 passed** (3 flag-OFF existing + 8 flag-ON,
including `/work` and `/matters/[id]` require-authentication checks with the 2B flags on and no
page-level errors).

## 25. Manual-review result
The public/unauthenticated surfaces were driven live (both flag states, desktop + mobile). **Authenticated
Work Queue and Matter Command Centre views could not be rendered live** — they require sign-in, and the
database is unavailable (Docker daemon down; Postgres/Redis closed). Their behaviour is validated by the
server-side view-model unit tests (firm scoping, cross-firm 404, permission gating, sorting, bounding)
and the component tests (rendered with injected view models). Playwright confirms both routes are
protected (redirect to sign-in) and error-free. **No production authentication bypass was added**, and no
live authenticated review is claimed.

## 26. Environmental blockers
No local DB/Redis (Docker daemon down) → authenticated views not driven live; recurring Windows EBUSY
file-lock on OneDrive during `npm ci` (resolves on retry).

## 27. Deferred functionality
Work Queue: time/billing tasks, escalation/inactivity signals. Matter Command Centre: party graph,
undertakings, approvals workflow, editable chronology, document comparison/OCR/AI, communications/portal
messaging, real WIP/billing, workflow authoring. All prohibited items remain unimplemented.

## 28. Remaining UX risks
- Work Queue qualitative depth is bounded by the current data model (no dedicated task entity).
- Matter Pulse WIP reads "restricted" universally until a finance subsystem exists — the financial
  section clarifies availability for authorised users.
- Authenticated flows unverified live pending a local database.

## 29. Recommendation for Milestone 2C
Proceed to Client 360 and the document workspace. Introduce the `Contact` entity (tracked in the tenant
inventory / DB migration plan) — the Command Centre header's client display is the seam. Reuse the 2B
view-model pattern (server-built, firm-scoped, permission-aware, bounded) and the Work Queue/Matter
components. Stand up a local database to run the authenticated flows live and replace the
"unavailable/restricted" financial and communications placeholders with real data as those subsystems land.
