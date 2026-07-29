# Milestone 3M — Security Closure

Status date: 2026-07-29. Branch: `feature/enluka-role-workspaces-3m`.

This document records the security posture entering Milestone 3M and the human
actions required to close outstanding release risks. It prints no secrets. Where a
credential cannot be rotated from the engineering environment, the exact human
action is stated.

## 1. Secret rotation status

Operational credentials were used during the 3A-3L activation sessions (demo and
production database URLs, the Vercel deployment token, the demonstration
administrator password). None of these are committed: `.gitignore` ignores
`.env*` and only the secret-free template `.env.staging.example` is tracked; a
scan of tracked files shows no `.env`, `.pem`, `.key`, credential or secret file.

Required human actions (cannot be performed from this environment — they need the
Neon, Vercel and Supabase/Auth consoles):

| Credential | Action required | Owner | Status |
| --- | --- | --- | --- |
| Demonstration database password (Neon `ep-morning-bread`) | Rotate in Neon; update `DATABASE_URL` on the `enluka-lexsuite-demo` Vercel project | Platform owner | OUTSTANDING |
| Production database password (Neon `ep-shy-bonus`) | Rotate in Neon; update `DATABASE_URL` on the `enluka-lexsuite` Vercel project | Platform owner | OUTSTANDING |
| Vercel deployment token | Revoke the token used for CLI deploys; issue a new scoped token | Platform owner | OUTSTANDING |
| Demonstration administrator password | Reset from the auth console | Platform owner | OUTSTANDING |
| Sessions / refresh tokens | Force re-authentication after the DB/admin rotations | Platform owner | OUTSTANDING |
| AI provider key | Not applicable — no live provider key has ever been configured (fake provider only). Nothing to rotate. | — | N/A |
| Storage / Redis credentials | Not applicable in the current deployment (no external object store or Redis provisioned for 3A-3M). | — | N/A |

3M introduces **no new secrets** and enables **no live provider**, so it adds no
new rotation obligations of its own.

## 2. GitHub and deployed-source reconciliation

- Remote: `github.com/leno07/enluka-legal`.
- `master` carries 3A-3L and is the source that was deployed to demo and
  production via the Vercel CLI. `master` has **not been pushed** to GitHub this
  programme; the deployed source and the GitHub remote may diverge.
- 3M work lives on `feature/enluka-role-workspaces-3m` and is **not merged** and
  **not deployed** (per the milestone stop condition).
- Required human action: decide whether to push `master` (and later this branch,
  after review) to the GitHub remote so the remote reflects deployed source.

## 3. Production migration-history status

- Demo uses `prisma migrate deploy` against a clean history.
- Production has a divergent history; migrations are applied by `migrate diff`
  plus a reviewed SQL delta, excluding the intentional `DROP TABLE
  "playing_with_neon"`.
- 3M adds **no database migration** (the workspace layer is derived from existing
  data). There is therefore no 3M production migration to rehearse or apply.

## 4. Production schema-drift status

- After 3J's additive migration, production converged: the only outstanding diff
  is the intentionally excluded stray-table drop.
- 3M does not change the schema, so no new drift is introduced.

## 5. AI provider mode

- `resolveProviderMode` returns **fake** unless `AI_PROVIDER_MODE=live` AND
  `ANTHROPIC_API_KEY` are both set. Neither is set on demo or production.
- Production remains in **deterministic fake-provider mode** for 3M. Enabling the
  live provider is explicitly out of scope for this milestone and requires
  separate authorisation plus a red-team pass against the live model.

## 6. AI kill-switch status

- `isAiKillSwitchEngaged` disables all AI runs when `AI_KILL_SWITCH` is truthy,
  regardless of flags, roles or policy. It is covered by unit tests and the
  red-team harness. To engage in an incident: set `AI_KILL_SWITCH=1` on the
  affected Vercel project (no deploy required).

## 7. Monitoring status

- Application health endpoint exists (`/api/health`). Structured, redacted AI
  telemetry and incidents are recorded (`AiUsage`, `AiIncident`) and surfaced in
  the Governance view.
- No external APM/log-aggregation provider is provisioned. Recommended before any
  live-provider rollout (tracked for 3N/production-hardening).

## 8. Administrator access closure (new in 3M)

- Before 3M, the single `ADMIN` role sat at the top of the role hierarchy and
  passed every `hasMinRole` permission check, including matter read. The legacy
  routes retain that behaviour (unchanged, to preserve working behaviour).
- 3M introduces the workspace capability model in which the System Administrator
  persona (mapped from `ADMIN`) holds **no** confidential-matter, legal-work,
  finance, legal-hold, compliance or high-risk-AI capability. The new workspace
  view models and Review Centre enforce this; the System Administrator workspace
  exposes only aggregate, non-confidential operational signals.
- Outstanding, documented follow-up: tighten the **legacy** permission matrix so a
  pure platform administrator no longer passes `matter.read` through
  `hasMinRole`. This is a behaviour change to existing routes and is deferred to a
  dedicated, separately-approved change with its own migration/observation plan
  (candidate for 3N). Until then, the separation is enforced in the new workspace
  layer (default-OFF flags) and documented here as a known limitation.

## 9. Outstanding production risks (summary)

1. Shared secrets from prior sessions remain unrotated (s.1) — HUMAN ACTION.
2. `master` not reconciled to the GitHub remote (s.2) — HUMAN DECISION.
3. Legacy admin matter access not yet tightened at the route layer (s.8) —
   DEFERRED, separately approved change.
4. No external monitoring before any live-provider rollout (s.7) — DEFERRED.
5. Live provider remains disabled by design (s.5) — INTENTIONAL for 3M.
