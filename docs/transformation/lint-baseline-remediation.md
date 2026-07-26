# Lint Baseline Categorisation & Remediation Plan (Milestone 2D, Part Q/T)

## Current baseline
`npm run lint` → **110 errors + 33 warnings** (unchanged by milestones 1C–2D; the
transformation surface adds **zero**).

### By rule
| Rule | Errors | Warnings |
|---|---|---|
| `@typescript-eslint/no-explicit-any` | 109 | 0 |
| `react-hooks/preserve-manual-memoization` | 1 | 0 |
| `@typescript-eslint/no-unused-vars` | 0 | 29 |
| `react-hooks/exhaustive-deps` | 0 | 4 |

### By area (all PRE-transformation legacy code)
| Area | Errors | Warnings |
|---|---|---|
| `src/app/(dashboard)` legacy pages | 63 | 28 |
| `src/app/api` legacy routes | 24 | 3 |
| `src/lib/tenant.ts` (legacy helper) | 12 | 0 |
| `src/components/matters` (legacy) | 9 | 0 |
| `src/components/auth` (legacy) | 2 | 0 |
| `prisma/seed.ts` / `src/lib/auth-middleware.ts` | 0 | 2 |

## Key finding
**Every one of the 110 errors is in pre-transformation legacy code.** The
transformation surface (feature flags, tenant repository/context, document-workspace,
document-lifecycle, staging, security/rate-limit, malware-scan, the new API routes
and components, and all new tests) is **lint-clean** — verified per milestone by
targeted linting showing zero added errors/warnings.

Therefore Part T's rule — *"fix errors in production paths touched by the
transformation"* — is already satisfied: the transformation did not introduce or
inherit lint errors in the code it owns.

## Remediation plan for legacy debt (controlled, not global)
1. **Do not** globally disable ESLint, downgrade rules, or ignore folders.
2. `no-explicit-any` (109): replace `any` with precise types or `unknown` +
   narrowing, area by area, starting with `src/app/api` (24) as it is closest to
   production request handling, then `src/lib/tenant.ts` (12), then the legacy
   dashboard pages. Each area is a small, reviewed PR with tests unaffected.
3. `preserve-manual-memoization` (1) + `exhaustive-deps` (4): fix the specific hooks;
   verify no behavioural change.
4. `no-unused-vars` (29 warnings): remove or prefix intentionally-unused bindings.
5. Track progress in a checklist; the technical owner signs off remaining items or
   accepts them explicitly before production (see `production-release-gates.md`).

## Production-readiness position
The release candidate should **not** be recommended for production while material
lint **errors** remain in active production code (chiefly `src/app/api`). These are
legacy — not introduced by the transformation — but they gate production per Part T
and must be remediated or explicitly accepted by the technical owner with a tracked
plan. The transformation code itself is clean.
