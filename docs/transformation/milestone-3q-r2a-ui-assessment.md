# Milestone 3Q-R2A — Legal-Research UI Assessment (s.2)

State of the research implementation at the start of R2A (`4e1b6f8`).

## Application layer (present — do not recreate)

| Layer | Location | State |
| --- | --- | --- |
| Feature flags | `src/lib/feature-flags.ts` | `legal_research_workspace` (parent) + children, all default OFF |
| Provider contracts | `src/lib/legal-research/contracts` | Complete |
| Providers | `src/lib/legal-research/providers` | Find Case Law fixture, BAILII link-out, Lexis/Westlaw unavailable |
| Entitlements | `src/lib/legal-research/entitlements` | Two-gate (capability + provider) — excludes System Admin |
| Citations | `src/lib/legal-research/citations` | Format vs treatment, no-good-law, duplicates |
| Repository (persistence) | `src/lib/legal-research/repository` | Queries, memos+citations, reviews, requests, entitlements, audit |
| Orchestration | `src/lib/legal-research/research-service` | Per-provider search, not exhaustive |
| Memo workflow | `src/lib/legal-research/memo-workflow` | Fake generator, no-invention, no-auto-approve |
| E2E flow | `src/lib/legal-research/e2e-flow` | request→memo→review→link→audit |
| View models | `src/lib/legal-research/view-models` | Research Home sections |
| Route guard | `src/lib/legal-research/route-guard` | Flag + capability decision (tested) |
| API routes | `src/app/api/research/{memos,queries}` | Two routes present |

## UI pages

| Page | State before R2A |
| --- | --- |
| Research Home | ABSENT |
| Search Authorities | ABSENT |
| Saved Research | ABSENT |
| Research Memos | ABSENT |
| Authorities by Matter | ABSENT |
| Current Awareness | ABSENT |
| Provider Access | ABSENT |
| Research Requests | ABSENT |
| Citation Review | ABSENT |

Navigation carries a `Legal Research` item (`/research`) marked `planned`.

## Design system (reuse)

`PageHeading`, `SectionHeading`, `EmptyState`, `InlineAlert`, `Spinner`/`PageLoading`,
`StatusBadge` (text + shape, never colour-only). Pages are client components using
`useApi` (Bearer token) + React Query + `useFeatureFlag`.

## Playwright

`playwright.config.ts` runs `next start` on two ports with placeholder DB + JWT for
static/redirect smoke only (`e2e/smoke.spec.ts`, `e2e/new-shell.spec.ts`). Data-backed
pages need a real/test database. The prior "server could not start" was an
outer-timeout during startup, not a config defect; R2A makes execution deterministic
and adds DB-independent research specs.

## R2A plan

Build the nine pages connected to repository-backed routes; add the routes the pages
need (search + provider-access are DB-light and render real fixture/provider data;
the rest render proper empty/error states without a DB). Flip the nav item to live
behind the flag. Remediate Playwright and add DB-independent browser + a11y specs.
Data-backed browser flows that need a populated DB are documented as requiring
staging (platform-owner blocker).
