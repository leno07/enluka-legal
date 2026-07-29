# Milestone 3Q — Secret Rotation Register (Gate A, s.2)

Records rotation STATUS only. No secret values are stored here. Previously shared
credentials are treated as COMPROMISED until rotation is evidenced. Rotation of
live credentials in the Neon / Vercel / auth consoles cannot be performed from the
engineering environment; those rows are HUMAN actions.

## Repository/history secret scan

CORRECTION (2026-07-29): an earlier version of this section recorded the repository
as CLEAN. A pre-push content scan then found a REAL hardcoded PRODUCTION Neon
connection string (with a live password) in `scripts/seed-neon.mjs` and
`scripts/migrate-key-dates.mjs`, introduced by commit `022e8d6` ("Add key dates
feature…") which is **already on `origin/master`** (prior exposure). This is the
same production credential rotated below.

Remediation (this session): both scripts now use a guarded
`process.env.DATABASE_URL` (`scripts/lib/database-script-guard.mjs`) with no
hardcoded value; the production password has been ROTATED by the platform owner.
The rotated value is NOT present anywhere in Git.

- **Current tree**: no committed secret values (verified after remediation).
- **New commits (after `origin/master`)**: no secret values.
- **Existing historical finding**: the OLD (now-rotated, therefore neutralised)
  value remains in commit `022e8d6` and in `origin/master` history — NOT removed
  (history was not rewritten). A history purge (BFG/`git filter-repo`) is a separate,
  explicitly-authorised operation; rotation already neutralises the exposed value.

`.env*` is git-ignored; only the secret-free `.env.staging.example` is tracked.

## Register

| Credential category | Environment | Rotation status | Responsible owner | Completion time | Evidence ref | Outstanding action |
| --- | --- | --- | --- | --- | --- | --- |
| PostgreSQL password | demo (Neon ep-morning-bread) | OUTSTANDING | Platform owner | — | — | Rotate in Neon; update DATABASE_URL on demo Vercel project |
| PostgreSQL password | production (Neon ep-shy-bonus) | **ROTATED** | Platform owner | 2026-07-29 — exact time not recorded | platform-owner confirmation (masked; date 2026-07-29, exact time not recorded; no value stored) | Rotation confirmed by the platform owner |
| Old production credential invalidation | production (Neon ep-shy-bonus) | REQUIRES_VERIFICATION | Platform owner | — | — | Confirm the OLD (previously exposed) value no longer authenticates |
| Production DATABASE_URL updated in secret store | production (Vercel/prod) | REQUIRES_VERIFICATION | Platform owner | — | — | Confirm prod DATABASE_URL points at the rotated credential and prod connects |
| Deployment token | Vercel | OUTSTANDING | Platform owner | — | — | Revoke the CLI token used in prior sessions; issue a new scoped token |
| Administrator password | demo | OUTSTANDING | Platform owner | — | — | Reset from the auth console |
| Sessions / refresh tokens | demo + production | OUTSTANDING | Platform owner | — | — | Force re-authentication after the DB/admin rotations |
| Redis credentials | — | NOT APPLICABLE | — | — | — | No Redis provisioned in demo/prod (see staging gap) |
| Storage credentials | — | NOT APPLICABLE | — | — | — | No external object store provisioned in demo/prod |
| AI provider key | all | NOT APPLICABLE | — | — | — | No live provider key has ever been configured (fake provider only) |
| Provider sandbox credentials | — | NOT APPLICABLE | — | — | — | No sanctions/InfoTrack/Lexis/Westlaw sandbox exists |

## Determination

The repository is clean of committed secrets. Rotation of the operational
credentials shared in prior sessions remains **OUTSTANDING** and is a human action
in the respective consoles. Until rotation is evidenced, those credentials must be
treated as compromised and must not be used for any production action. This is a
Gate A blocker for any production step (it does not block the code-closure work).
