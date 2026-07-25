# Milestone 1A — Test Harness & Safety Gate: Baseline Report

_Branch: `feature/enluka-legal-transformation`. Date: 2026-07-25._
_Scope: establish an automated test harness **before** any tenancy, schema, queue or
behaviour change. No production functionality was modified._

---

## 1. Scope completed
- Vitest unit-test infrastructure (Node default env; jsdom opt-in for components).
- Playwright smoke-test infrastructure (runs the built app; Chromium installed).
- 55 unit tests over the security-critical surface (roles, permissions, auth, auth
  middleware, tenant scoping, route-protection middleware) + 2 component-harness tests.
- 3 Playwright smoke tests (landing, sign-in form, protected-route redirect).
- Repeatable quality commands (`type-check`, `test`, `test:watch`, `test:coverage`,
  `test:e2e`, `check`).
- This baseline report.
- Green production build preserved.

**Not started (correctly out of scope for 1A):** Milestone 1B, UI/Phase-1, schema/migrations,
`OutboxEvent`/`ProcessedEvent`, worker implementation, async bundle generation, RLS,
feature-flag service, application-shell replacement, reference-component integration.

## 2. Files created
| Path | Purpose |
|---|---|
| `vitest.config.ts` | Vitest config: `@/*` alias via `vite-tsconfig-paths`, Node env, coverage excludes (generated / ui / docs / build). |
| `vitest.setup.ts` | Loads `@testing-library/jest-dom`; sets a test-only `JWT_SECRET` default. |
| `playwright.config.ts` | Smoke config; boots `next start` on port 3100 with dummy env for static/redirect paths. |
| `__tests__/unit/lib/roles.test.ts` | Role hierarchy + privilege helpers (9). |
| `__tests__/unit/lib/permissions.test.ts` | Permission matrix, deny-by-default (9). |
| `__tests__/unit/lib/auth.test.ts` | Password hashing + JWT sign/verify, fail-safe cases (9). |
| `__tests__/unit/lib/auth-middleware.test.ts` | `getAuthUser`/`requireAuth`/`requireRole` (9). |
| `__tests__/unit/lib/tenant.test.ts` | Tenant scoping + cross-tenant defence + coverage-gap doc (11). |
| `__tests__/unit/proxy-middleware.test.ts` | Edge middleware route protection (8). |
| `__tests__/unit/components/button.test.tsx` | jsdom + RTL harness proof (2). |
| `e2e/smoke.spec.ts` | Playwright smoke flows (3). |
| `docs/transformation/milestone-1a-test-baseline.md` | This report. |

## 3. Files modified
| Path | Change | Justification |
|---|---|---|
| `package.json` | Added `type-check`, `test`, `test:watch`, `test:coverage`, `test:e2e`, `check` scripts; added test devDependencies. Existing scripts preserved. | Required by 1A. |
| `package-lock.json` | Locked new devDependencies. | Same package manager (npm); not regenerated. |
| `eslint.config.mjs` | Added `coverage/**`, `playwright-report/**`, `test-results/**` to `globalIgnores`. | Stops generated test output from polluting the lint baseline. Not a `src/` ignore. |
| `.gitignore` | Added `/playwright-report`, `/test-results`, `/.playwright`. | Keeps generated e2e artifacts out of git. |

**No production source, schema, or reference-pack file was modified.**

## 4. Dependencies added (devDependencies only — no production upgrade)
`vitest@^3`, `@vitest/coverage-v8@^3`, `vite-tsconfig-paths@^5`, `jsdom@^25`,
`@testing-library/react@^16`, `@testing-library/dom@^10`, `@testing-library/jest-dom@^6`,
`@vitejs/plugin-react@^4`, `@playwright/test@^1`. Next.js, React, Prisma, etc. untouched.

## 5. Test structure
```
__tests__/unit/lib/*.test.ts        # pure-logic security/tenancy units (Node env)
__tests__/unit/proxy-middleware.test.ts
__tests__/unit/components/*.test.tsx # jsdom + RTL
e2e/smoke.spec.ts                    # Playwright (separate runner, *.spec.ts)
```
Vitest matches `*.test.{ts,tsx}` and excludes `e2e/**` + `*.spec.ts`; Playwright owns `e2e/`.
The pre-existing empty `__tests__/{integration,e2e,unit/validators}` scaffolds remain for 1B.

## 6. Unit-test results — `npm run test`
| Metric | Value |
|---|---|
| Command exit | **0** |
| Test files | 7 passed / 7 |
| Tests | **57 passed** / 57 |
| Failed | 0 |
| Skipped | 0 |
Breakdown: roles 9 · permissions 9 · auth 9 · auth-middleware 9 · tenant 11 · proxy 8 · button 2.

## 7. Playwright results — `npm run test:e2e`
| Metric | Value |
|---|---|
| Browser install (`playwright install chromium`) | exit **0** (Chromium Headless Shell 151) |
| Command exit | **0** |
| Tests | **3 passed** / 3 (landing loads · sign-in form renders · `/dashboard` redirects to `/login`) |
No environmental blocker. `next start` booted on port 3100 and served the static/redirect paths
without a database (dummy env).

## 8. Coverage results — `npm run test:coverage` (exit 0)
Security-critical modules are the intended, well-covered surface:

| Module | Stmts | Branch | Funcs |
|---|---|---|---|
| `src/lib/auth.ts` | 100% | 100% | 100% |
| `src/lib/permissions.ts` | 100% | 100% | 100% |
| `src/lib/roles.ts` | 100% | 100% | 100% |
| `src/lib/tenant.ts` | 95.8% | 94.4% | 100% |
| `src/lib/auth-middleware.ts` | 78.4% | 100% | 75% |
| `src/middleware.ts` | covered by proxy tests | | |

**Whole-repo summary:** Statements 2.69% (253/9404) · Branches 44.27% (58/131) ·
Functions 20.65% (19/92). The low global figure is expected: the denominator is the entire
application (routes, components, providers), which 1A deliberately does **not** test. The
meaningful figure is near-total coverage of the auth/RBAC/tenancy core.

## 9. Type-check — `npm run type-check`
`tsc --noEmit` → exit **0**. App source and all new test/config files type-check with **no
weakening** of `strict` mode. (`docs/` remains excluded, per Milestone 0.)

## 10. Prisma validation — `npx prisma validate`
Schema **valid**, exit **0**. Schema untouched in 1A.

## 11. Lint baseline — `npm run lint`
| Scope | Errors | Warnings | Exit |
|---|---|---|---|
| **New 1A files only** (`vitest*/playwright config`, `__tests__`, `e2e`) | **0** | **0** | 0 |
| **Full repo** (`eslint .`) | **110** | **33** | 1 |

The full-repo figure is **identical to the Milestone 0 baseline** (110 errors + 33 warnings) —
all pre-existing in `src/` (mostly `@typescript-eslint/no-explicit-any`). Milestone 1A introduced
**zero** new lint problems. ESLint was **not** globally disabled, errors were **not** downgraded to
warnings, and no `src/` ignore was added. (A transient +1 warning came only from the generated
`coverage/` output; adding generated dirs to ESLint's ignore list removed it.)

## 12. Production build — `npm run build`
`prisma generate && next build` → exit **0**. `✓ Compiled successfully`, 27/27 static pages
generated. Build remains **green**.

## 13. Security / tenancy defects exposed by tests
- **[S1 — reconfirmed, pre-existing] Partial tenant auto-scoping.** `tenant.test.ts` proves the
  covered models (`Matter`, `EscalationPolicy`, `AuditLog`) are correctly scoped and that a
  client-supplied `firmId` **cannot** override the authenticated tenant (positive result). A
  deliberately-passing test also **documents the gap**: models outside that set (`User`,
  `Document`, `Direction`, `Bundle`, …) are **not** auto-scoped and rely on manual per-route
  `firmId` filters. This is the existing risk **S1** from the Milestone 0 risk register — not a new
  regression. **No code was changed**; it is now guarded by a test so a fix (or regression) in 1B
  is visible.
- **No new defect discovered.** No production behaviour was altered, so no "smallest safe fix" was
  required this milestone.
- **Note:** the permission matrix currently has **no financial resource**, so "sensitive financial
  permissions restricted" is **N/A** today; administrative restrictions (`audit_log`,
  `escalation_policy`, `firm manage`) are covered and pass.

**Failure classification:** Newly introduced failures — **none**. Existing repository failures —
the 110 lint errors (pre-existing `src/` tech debt). Environmental blockers — **none**. Genuine
security defects — the S1 tenancy-coverage gap (already tracked; unchanged).

## 14. Items deferred to Milestone 1B
- Expand tenant auto-scoping to all tenant-owned models + `TenantContext` repository pattern; add
  RLS scripts (closes S1/S2).
- Feature-flag service.
- Transactional outbox (`OutboxEvent` + `ProcessedEvent`) + idempotency wiring.
- Audit-failure hardening; job monitoring / DLQ.
- Integration tests (`__tests__/integration/api`, `.../workers`) and validator unit tests
  (`__tests__/unit/validators`) — scaffold dirs already present.
- Broader component/interaction tests (harness proven ready).
- Raise whole-app coverage as routes/domains are refactored.

## 15. Recommendation on Milestone 1B
**Safe to begin Milestone 1B.** The safety gate is in place: the auth/RBAC/tenancy core is
near-fully covered, the build/type-check/prisma checks are green, the lint baseline is unchanged,
and e2e smoke confirms the app boots and protects routes. Recommended first 1B step: close **S1**
(full tenant scoping + repository pattern) — it is now test-guarded, so the change can be made with
immediate regression feedback. Introduce it behind the forthcoming feature-flag service and add
integration tests alongside.
