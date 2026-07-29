# Playwright Server Remediation (Milestone 3Q-R2A, s.16)

## Root cause of the prior "server could not start"

The 3Q report recorded that the Playwright web server "could not start". Investigation
in R2A shows this was NOT a configuration defect:

- `test:e2e` runs `playwright test`, whose `webServer` starts `next start` on two
  isolated ports (3100 flag-OFF, 3101 flag-ON), each with a 120s startup budget.
- `next start` requires a prior `npm run build` (a `.next` directory).
- The earlier attempt wrapped the run in a ~90s OUTER timeout, which killed the
  server during its legitimate startup window (before it became ready). The failure
  was the truncation, not the server.

Evidence: with the build present and an adequate timeout, Playwright executes
normally — the servers start, and tests run to completion.

## Deterministic configuration (verified)

The config already satisfies the safety requirements, confirmed and extended in R2A:

- **Cannot target production**: placeholder `DATABASE_URL` / `JWT_SECRET` are used;
  static/redirect paths do not touch a database. No production host is referenced.
- **Fake providers**: `AI_PROVIDER_MODE=fake` is pinned on the flag-ON server.
- **Isolated ports**: 3100 / 3101.
- **Feature flags**: the flag-ON server now enables `role_workspaces_v2` +
  `legal_research_workspace` so the research routes exist.
- **Clean start/stop**: `next start` starts and is torn down by Playwright per run.
- **Useful logs**: failures write an error-context file per test.

Timeouts were NOT increased to mask a problem; the 120s budget is unchanged. The fix
was to run with the build present and without an artificial outer timeout.

## Research specs (executed and passing)

`e2e/research.spec.ts` (flag-ON project), 4/4 pass:

1. Unauthenticated `/research` redirects to `/login`.
2. Every research sub-route is protected by the edge middleware.
3. `/api/research/providers` refuses unauthenticated access (401).
4. The login redirect preserves the intended research destination.

These are DATABASE-INDEPENDENT (the redirect/401 happen before any data access).

## Honest state of the full e2e suite

- Chromium (flag-OFF) smoke + the research specs: **execute and pass**.
- `e2e/new-shell.spec.ts`: **5 pre-existing failures** unrelated to R2A. The landing
  hero was redesigned in an earlier milestone to use an animated rotating word
  ("clarity"/"control"/…), so the heading/copy assertions in that spec are stale.
  These predate this milestone and are not caused by the research work; they should
  be updated in a separate change. They are reported as failing, not passing.

## Data-backed browser flows (deferred to staging)

Populated research flows — real search results rendering, memo lists, matter research,
senior review through the UI — require a SEEDED test/staging database and an
authenticated session. There is no such database in this environment, so those flows
are documented as staging-dependent (platform-owner blocker), not asserted here.
