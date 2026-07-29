# Legal Research — UI Implementation (Milestone 3Q-R2A)

How the nine pages are built and connected.

## Structure

- `src/app/(dashboard)/research/layout.tsx` — flag + capability gate + sub-nav.
- `src/app/(dashboard)/research/{page,search,saved,memos,matters,current-awareness,
  providers,requests,citations}` — the nine pages (client components, React Query +
  `useApi` Bearer-token fetch).
- `src/components/lexsuite/research/*` — shared components: `research-status`
  (badges), `authority-card`, `provider-access-list`, `research-nav`,
  `research-states`.

## API routes (repository-backed)

`/api/research/{memos,queries,search,providers,saved,requests,citations}` and
`/api/research/matters/[matterId]/authorities`. All: `requireAuth` →
`createTenantContext` → `researchAccessDecision` (flag + capability, excludes System
Admins) → repository/providers → explicit DTOs. Firm-scoped; matter access enforced
on the by-matter route; input validated with zod; no raw Prisma objects, no provider
credentials, no cross-firm data, no unlicensed full text.

## Connected, not mocked

Search runs the real governed orchestration over `registeredProviders()` (Find Case
Law fixture + link-out + unavailable commercials), keeps results per provider, and
carries the not-exhaustive notice. Provider Access renders the real capability +
entitlement model. The list pages render real repository data when present and
explicit empty/error states otherwise. Fixture data is always labelled; it is never
presented as live.

## Design system

Reuses `PageHeading`, `SectionHeading`, `EmptyState`, `InlineAlert`, `Spinner`,
`StatusBadge` (text + shape, never colour alone). Warm paper surfaces, near-black
ink, serif editorial headings, restrained teal — no generic search-engine imitation,
no equal-card grids, no AI gradients, no chatbot bubbles, no fake analytics, no
relevance/confidence percentages, no unexplained ranking.

## Security

- Edge middleware now protects every `/research` route (added to matcher +
  prefixes) — an unauthenticated user is redirected to `/login` before any page.
- The client layout mirrors the server: feature-disabled and permission-denied
  states; System Administrators are denied.
- Source labels ensure fixture/link-out/commercial content is never shown as live.

## Status

Completed and connected: all nine pages + routes + shared components. Data-backed
populated states render from the repository when a database has data; in this
environment (no seeded DB) they show correct empty/error states. Populated-flow
browser verification requires a seeded staging database (documented in the R2A
report).
