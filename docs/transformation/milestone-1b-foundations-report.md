# Milestone 1B — Feature Flags, Tenant Enforcement & Mobile-Ready Architecture: Report

_Branch: `feature/enluka-legal-transformation`. Starting commit: `97cbb5e` (M1A safety harness)._
_Scope: feature-flag service, TenantContext + tenant repository boundary (closing part of the S1
gap), tenant/mobile assessments. No schema change, no migration, no worker/outbox/UI/native work._

## 1. Branch and starting commit
`feature/enluka-legal-transformation`, from `97cbb5e test: establish Milestone 1 safety harness`.
Pre-flight: 57 existing unit tests passed and type-check was clean before any change.

## 2. Scope completed
- **Part A** — typed server-side feature-flag service (7 flags, all default OFF) + 10 tests + `.env.example`.
- **Part B** — `tenant-model-inventory.md` classifying all 17 models.
- **Part C** — `TenantContext` boundary (fail-closed) + 7 tests.
- **Part D** — `TenantRepository` firm-scoped boundary for Matter/Document/KeyDate + 14 tests; two
  representative routes migrated (unscoped deletes → firm-scoped).
- **Part E** — `unscoped-prisma-usage.md` audit of ~85 call sites.
- **Part F** — `mobile-app-readiness.md`.
- **Part G** — `mobile-api-readiness-assessment.md`.
- **Part H** — 31 new tests; all 88 unit + 3 Playwright tests pass.

## 3. Files created
| Path | Purpose |
|---|---|
| `src/lib/feature-flags.ts` | Typed feature-flag registry + resolver + client-safe view. |
| `src/lib/tenant-context.ts` | `TenantContext` + fail-closed factory from trusted auth. |
| `src/lib/tenant-repository.ts` | Firm-scoped repository boundary (Matter/Document/KeyDate). |
| `__tests__/unit/lib/feature-flags.test.ts` | 10 tests. |
| `__tests__/unit/lib/tenant-context.test.ts` | 7 tests. |
| `__tests__/unit/lib/tenant-repository.test.ts` | 14 cross-firm tests (in-memory Prisma). |
| `docs/transformation/tenant-model-inventory.md` | Part B. |
| `docs/transformation/unscoped-prisma-usage.md` | Part E. |
| `docs/transformation/mobile-app-readiness.md` | Part F. |
| `docs/transformation/mobile-api-readiness-assessment.md` | Part G. |
| `docs/transformation/milestone-1b-foundations-report.md` | This report. |

## 4. Files modified
| Path | Change |
|---|---|
| `src/app/api/matters/[matterId]/documents/[documentId]/route.ts` | DELETE now uses `repo.documents.deleteById` (firm-scoped `deleteMany`). |
| `src/app/api/matters/[matterId]/key-dates/[keyDateId]/route.ts` | DELETE now uses `repo.keyDates.deleteById` (firm-scoped `deleteMany`). |
| `.env.example` | Documented 7 optional feature-flag env vars, all disabled by default. |
| `package.json` | (from M1A; unchanged in 1B). |

No `prisma/schema.prisma`, migration, worker, UI-shell, auth-format or reference-pack change.

## 5. Feature flags implemented
`new_app_shell`*, `matter_pulse`*, `async_bundle`, `deadline_intelligence`, `mobile_api_v1`,
`relationship_studio`, `private_matter_ai` (*= client-safe). All **default OFF**. Truthy env values:
`true/1/yes/on` (case-insensitive, trimmed); everything else = off. Unknown flags fail safe (false).
Provider interface allows a future per-firm DB provider without changing callers. `getClientSafeFlags`
exposes only allow-listed flags as `{key:boolean}` — no env names, secrets or config. **Flags never
gate authentication, authorisation or tenant isolation.**

## 6. Tenant-owned model inventory summary
17 models: **4 direct-firm** (Matter, EscalationPolicy, AuditLog, User-as-member), **9 parent/child-scoped**
(Direction, Document, Bundle, BundleDocument, CalendarEvent, KeyDate, Acknowledgement, MatterAssignment,
ShareLink), **2 auth/session** (RefreshToken, User-as-identity), **1 global** (Firm), **1 ambiguous**
(EscalationEvent — loose FKs, no `firm_id`, unused by routes → fail closed, needs schema change). Full
detail in `tenant-model-inventory.md`.

## 7. Repository methods added
`TenantRepository` (requires `TenantContext`; strips client `firmId`; mutations via `updateMany`/
`deleteMany` matching id + firm):
- **matters** (direct): `findById`, `findMany`, `create`, `updateById`, `deleteById`.
- **documents** (parent-scoped): `findById`, `findManyByMatter`, `createForMatter` (verifies parent
  firm — blocks cross-firm connect), `deleteById`.
- **keyDates** (parent-scoped): `findById`, `createForMatter`, `deleteById`.

## 8. Routes / services migrated
Two representative routes (both unscoped-delete → firm-scoped-delete):
`documents/[documentId]` DELETE and `key-dates/[keyDateId]` DELETE. Guards, messages and audit are
preserved; only the mutation became independently firm-scoped. ~9 remaining Medium-risk mutations are
documented for later migration in `unscoped-prisma-usage.md`.

## 9. Cross-firm tests added
14 repository tests using an in-memory Prisma that honours `firmId` + `matter:{firmId}` filters, proving:
Firm A reads/updates/deletes its own records; **cannot** read/update/delete Firm B records; a client
`firmId` cannot override the authenticated firm on create; cross-firm document attach is rejected;
Prisma receives the authenticated `firmId`; and global models are not firm-filtered. Plus 7
TenantContext tests (fail-closed on missing/empty firmId/userId) and 10 feature-flag tests.

## 10. Remaining unscoped Prisma usage
No fully-unscoped, unguarded mutation exists. ~9 Medium-risk mutations remain guarded only by a
preceding scoped find (`Matter.update`, `Direction.update`, `Bundle.update`, `KeyDate.update`,
`CalendarEvent`, notification/acknowledgement, firm-member `user.update`/`create`). Reads are already
firm/user-scoped. `EscalationEvent` cannot be enforced without a schema change. See `unscoped-prisma-usage.md`.

## 11. Mobile-readiness decisions
Recommend a **focused Expo/React Native app** (not a WebView wrapper) and evaluate a future
`apps/web|mobile` + `packages/contracts|design-tokens|validation` monorepo later — **no restructure now**.
20 architectural guardrails recorded; the 1B `TenantContext`/`TenantRepository` already gives a
transport-agnostic server-side tenant boundary a mobile API reuses. Key API finding: **access tokens are
Bearer (mobile-ready), but refresh is httpOnly-cookie-only → mobile blocker**, deferred to a dedicated
Mobile Access & Identity milestone. Details in `mobile-app-readiness.md` / `mobile-api-readiness-assessment.md`.

## 12. Store-readiness risks (must be re-verified before build/submission)
Apple SDK/Xcode minimums, Google Play target API, privacy disclosures / Data Safety, in-app + external
account-deletion, demo account, review notes, encryption/retention declarations, native permission
purposes, screenshots/metadata/support URLs. **Time-sensitive; not legal advice; not store-approval
assurance.**

## 13. Unit-test results — `npm run test`: exit **0**
**88 passed / 88** (10 files, 0 failed, 0 skipped). = 57 (M1A) + 31 new (feature-flags 10,
tenant-context 7, tenant-repository 14).

## 14. Coverage — `npm run test:coverage`: exit **0**
New modules: `feature-flags.ts` 100%/100%/100%; `tenant-context.ts` 100% stmts (91.7% branch);
`tenant-repository.ts` 79.8% stmts (100% branch — untested lines are the not-yet-migrated
`matters.findMany/updateById` and `keyDates.createForMatter`). Security core remains ~100%
(`auth`, `permissions`, `roles`, `tenant`). Whole-repo summary: Statements 4.58%, Branches 57.71%,
Functions 34.45% (denominator = whole app; unchanged intent from M1A). No thresholds lowered.

## 15. Playwright — `npm run test:e2e`: exit **0**
**3 passed / 3** (landing, sign-in form, protected-route redirect). Chromium already installed.

## 16. Type-check — `npm run type-check`: exit **0** (strict; not weakened).
## 17. Prisma validation — `npx prisma validate`: exit **0** (schema unchanged).

## 18. Targeted lint (files created/modified in 1B)
- **6 new files:** 0 errors, 0 warnings — clean.
- **2 modified route files:** 3 **pre-existing** issues on lines I did not touch (1 unused-import
  warning at line 4; 2 `no-explicit-any` errors in the untouched PATCH handler at lines 40/78). Left
  in place per the "do not fix unrelated historical lint issues" rule. My added lines are clean.

## 19. Full lint baseline — `npm run lint`: exit 1
**110 errors + 33 warnings — identical to the M0/M1A baseline.** Milestone 1B added **zero** new lint
errors and **zero** new lint warnings. ESLint not disabled; no `src/` ignore added.

## 20. Production build — `npm run build`: exit **0**
`✓ Compiled successfully`, 27/27 static pages. Green. (`npm ci` exit 0.)

## 21. Deferred schema changes
- Add `firm_id` (or a `Matter`/`CalendarEvent` relation) to **EscalationEvent** before it can be
  tenant-enforced.
- Consider `firm_id` on **Notification** if firm-level (not just user-level) queries are needed.
- Consider a **client channel** dimension on `AuditLog` (web/iOS/Android) for mobile audit.
- Outbox/processed-event tables remain deferred (Milestone 1C+), per the plan.

## 22. Recommendation for Milestone 1C
Proceed. Suggested 1C scope: (a) migrate the ~9 remaining Medium-risk mutations to repository methods
(`updateById`/`createForMatter` for Direction, Bundle, CalendarEvent, KeyDate.update, Matter.update,
notifications, firm-member); (b) the additive **outbox + processed-event** migration (the first schema
change), wired to `idempotency.runOnce`; (c) design the Mobile Access & Identity milestone (body-based
refresh for native, token rotation/revocation). RLS remains a later defence-in-depth step once the
repository boundary is broadly adopted.

---

### Security posture — explicit separation
- **Fixed security gaps (1B):** two unscoped delete mutations (Document, KeyDate) now firm-scoped at
  the mutation; a reusable fail-closed `TenantContext` + repository boundary now exists; client-`firmId`
  override is provably blocked on the migrated paths.
- **Remaining security gaps:** ~9 Medium-risk mutations still guarded only by a preceding find;
  `EscalationEvent` unenforceable without schema; no RLS yet; mobile refresh is cookie-only.
- **Existing technical debt:** 110 pre-existing lint errors (mostly `no-explicit-any`), unchanged.
- **Deliberately deferred mobile work:** all native/Expo/Capacitor/store work; mobile auth mechanism.
- **Store requirements needing later revalidation:** all items in §12.
