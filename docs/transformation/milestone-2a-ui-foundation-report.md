# Milestone 2A — UI Foundation & First Visible Screens: Report

_Branch: `feature/enluka-legal-transformation`. Starting commit: `6fac325`._
_Scope: design system, responsive shell, landing, sign-in, role-based dashboard foundation, Matter
Pulse — all new presentation gated by `new_app_shell` / `matter_pulse` (default OFF)._

## 1. Branch and starting commit
`feature/enluka-legal-transformation`, from `6fac325 docs: document Milestone 1C async infrastructure`.
Pre-flight: 120 tests passed, type-check clean, Prisma valid before changes.

## 2. Scope completed
Design tokens (A), shared primitives (B), responsive shell behind `new_app_shell` (C), public landing
(D), restyled sign-in (E), role-based dashboard foundation (F), Matter Pulse behind `matter_pulse`
(G), accessibility baseline (H), responsive checks (I), feature-flag wiring (J), tests (K), Playwright
flow coverage (L), docs (M). No Work Queue, Matter Command Centre, Client 360, document workspace,
legal accounting or native mobile.

## 3. Files created
Providers: `feature-flags-provider.tsx`. Lib: `ui-visibility.ts`. Components
(`src/components/lexsuite/`): `nav-config.ts`, `password-input`, `status-badge`, `page-heading`,
`section-heading`, `empty-state`, `inline-alert`, `loading`, `matter-pulse`, `app-shell`,
`sign-in-screen`, `landing`, `dashboard-home`, `dashboard-fixtures.ts`. Tests: `nav-config.test.ts`,
`feature-flags-provider.test.tsx`, and lexsuite component tests (`matter-pulse`, `dashboard-home`,
`primitives`, `app-shell`, `sign-in-screen`). E2E: `new-shell.spec.ts`. Docs: `ui-design-system.md`,
`ui-route-mapping.md`, `milestone-2a-ui-foundation-report.md`.

## 4. Files modified
`src/app/globals.css` (tokens added alongside existing), `layout.tsx` (serif font + flags provider),
`page.tsx` (landing behind flag), `(auth)/login/page.tsx` (new sign-in behind flag),
`(dashboard)/layout.tsx` (shell behind flag), `(dashboard)/dashboard/page.tsx` (dashboard behind
flag), `vitest.setup.ts` (RTL cleanup), `playwright.config.ts` (two-flag-state servers).

## 5. Tokens implemented
`--ink-950/800`, `--paper`, `--surface`, `--line`, `--brand-700/500`, `--accent-500`, `--danger-600`,
`--success-600`, plus semantic `--warning-600`, `--muted-ink`, `--nav-bg`, `--elevated`, `--disabled`,
`--focus-ring`, `--shadow-soft`, `--radius-card/control`, `--space-page`. Exposed as Tailwind utilities
via `@theme` (`bg-paper`, `text-ink`, `text-brand`, `border-line`, `font-serif`, …). Existing shadcn
tokens untouched.

## 6. Components created
Reused existing shadcn primitives (Button, Input, Card, Badge, Checkbox, Select, Textarea, Skeleton,
Dialog, Sheet, Label, Form). Added composites: PasswordInput, StatusBadge, PageHeading, SectionHeading,
EmptyState, InlineAlert, Spinner/PageLoading, plus feature components MatterPulse, AppShell, SignInScreen,
Landing, DashboardHome, and the pure `nav-config` + `ui-visibility` helpers.

## 7. Landing-page changes
`/` now serves an editorial landing (flag ON) with hero “Run every matter with clarity, control and
confidence.”, sign-in + request-demonstration CTAs, capability overview, an original Matter Pulse
product preview (no stock imagery), a security/audit trust section with careful compliance wording,
and a footer. Server-rendered and usable without JavaScript. Flag OFF preserves the redirect to `/login`.

## 8. Sign-in changes
Restyled editorial sign-in (flag ON): labelled work-email + password, accessible show/hide, autocomplete
preserved, visible loading (`aria-busy`), generic failure message (no account-existence disclosure),
register link. **Authentication endpoint, cookie/token handling, validation and redirect are unchanged**
(same `loginSchema` + `useAuth().login`). Flag OFF keeps the existing screen.

## 9. Shell changes
New role-aware, responsive shell (flag ON) with intent-based nav, persistent desktop rail, accessible
mobile drawer, skip-to-content link, `<main>` landmark, explicit active route, firm/user context, and a
sign-out reusing existing auth. Nav filtered by `visibleNavFor(role)`; planned routes shown as disabled
“Soon”. Flag OFF preserves the existing Sidebar/Topbar shell. No cookie/JWT/session changes.

## 10. Dashboard changes
New editorial dashboard (flag ON): priorities first, then secondary “at a glance” metrics (from the live
`/api/dashboard` query), exceptions, recent activity, and a role-specific panel (finance/admin hidden
without permission). Qualitative rows are clearly-labelled demonstration fixtures. Flag OFF keeps the
existing dashboard.

## 11. Matter Pulse changes
Implemented per the required prop shape (+ `canViewFinancials`, `unresolvedApprovals`): urgency, next
deadline (“None confirmed” when missing), open tasks, client signal, unbilled WIP (en-GB GBP; “Restricted”
without permission), risk flags, approvals. Status via text + badge, never colour alone. Responsive.

## 12. Feature-flag behaviour
`new_app_shell` and `matter_pulse` are independently controllable, default OFF, surfaced to the client
only via the allow-listed `getClientSafeFlags()` → `FeatureFlagsProvider`. Flag OFF preserves existing
behaviour on every surface; ON activates the new presentation. **No flag gates auth, RBAC or tenancy**;
server-side permission checks are unchanged. Tests cover both states.

## 13. Responsive results
Playwright verified **no horizontal overflow** at 375px (landing) and 390px (sign-in) against the running
app; forms remain usable and unclipped on mobile; desktop uses the persistent rail. Breakpoints
375/390/768/1024/1440 targeted by the layout.

## 14. Accessibility checks
Skip link + `<main>` landmark (tested), `aria-current` active route (tested), labelled fields with
`aria-describedby` error association, accessible show/hide (`aria-pressed`), accessible sign-out and menu
buttons (tested), status-by-text (tested), `role=alert`/`role=status` alerts (tested), keyboard focus
order verified live (email→password), `motion-reduce` on spinners. 200% zoom and full screen-reader
passes not automated (documented).

## 15. Unit tests added
34 (nav-config 6, feature-flags-provider 3, matter-pulse 6, dashboard-home 5, primitives 6, app-shell 5,
sign-in-screen 3). Total suite **154** (was 120).

## 16. Unit-test result — `npm run test`: exit **0**
**154 passed / 154** (22 files, 0 failed, 0 skipped).

## 17. Coverage — `npm run test:coverage`: exit **0**
New components well covered: app-shell 100%, inline-alert 100%, status-badge 100%, nav-config 100%,
ui-visibility 100%, matter-pulse 98.6% (+ dashboard-home / sign-in-screen / password-input via their
suites). Whole-repo: Statements 14.04%, Branches 71.3%, Functions 50.57%. No thresholds lowered.

## 18. Type-check — `npm run type-check`: exit **0** (strict, not weakened).
## 19. Prisma validation — `npx prisma validate`: exit **0**; `prisma format`: exit **0** (schema unchanged).

## 20. Targeted lint (files created/modified in 2A)
All new components, providers, helpers, tests and e2e specs: **0 errors, 0 warnings**. The only findings
in a materially-modified file are **pre-existing** `no-explicit-any` (11) and unused-import warnings in
`(dashboard)/dashboard/page.tsx`, confirmed present in git HEAD and left per “do not fix unrelated
historical lint issues.”

## 21. Full lint baseline — `npm run lint`: exit 1
**110 errors + 33 warnings — identical to the M0–M1C baseline. Zero new errors, zero new warnings.**
ESLint not disabled; no `src/` ignore added.

## 22. Production build — `npm run build`: exit **0** (`✓ Compiled successfully`; `/` and `/login` now
dynamic/flag-gated; no PrismaClient-in-browser errors; `npm ci` exit 0 after one transient Windows
EBUSY file-lock retry).

## 23. Playwright — `npm run test:e2e`: exit **0**, **9 passed** (3 flag-OFF existing + 6 flag-ON new:
landing hero/CTAs, new sign-in fields + show/hide, mobile no-overflow ×2, keyboard reachability,
protected redirect).

## 24. Manual UI review
The running app **was** exercised via automated browser checks (two `next start` servers, both flag
states, Desktop Chrome + 375/390px mobile): landing (desktop + mobile), sign-in (desktop + mobile,
show/hide, keyboard order, no overflow), protected-route redirect, and the landing Matter Pulse preview.
**Authenticated surfaces could not be viewed live** — signing in requires a database, and Postgres/Redis
are unavailable in this environment (Docker daemon down). The dashboard, in-context shell and permission
variants of Matter Pulse are therefore validated by component tests and the live landing preview rather
than a logged-in session. No separate interactive human review was performed (agent environment); 200%
zoom and a full screen-reader pass were not automated.

## 25. Screens requiring future work
Register screen restyle; matter list / Matter Command Centre; Work Queue; Client 360; document workspace;
deadline studio; time/billing and ledger views; the planned nav routes (`/work`, `/clients`, `/documents`,
`/finance`, `/relationships`, `/insights`); forgot-password route; embedding Matter Pulse on the live
matter page.

## 26. Risks and deferred work
- **Environmental:** authenticated UI not driven live (no DB); 200% zoom / full SR pass not automated.
- **Deferred product:** all 2B/2C screens above; only the shell wraps existing pages in 2A.
- **Existing tech debt:** 110 pre-existing lint errors (unchanged), incl. the dashboard page `any`s.
- **Fixtures:** dashboard qualitative rows are demonstration data, clearly labelled and isolated from the
  live query.

## 27. Recommendation for Milestone 2B
Proceed to the Work Queue and Matter Command Centre. Build them as new pages inside the flagged shell,
reusing the 2A primitives (PageHeading, StatusBadge, EmptyState, Matter Pulse) and the `visibleNavFor`
model. Before 2B, ideally stand up a local database so the authenticated dashboard/shell can be reviewed
live and the fixtures replaced with real queries. Keep everything behind `new_app_shell` until parity,
then plan flag removal.
