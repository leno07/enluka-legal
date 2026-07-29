# Milestone 3Q — Secret Rotation Register (Gate A, s.2)

Records rotation STATUS only. No secret values are stored here. Previously shared
credentials are treated as COMPROMISED until rotation is evidenced. Rotation of
live credentials in the Neon / Vercel / auth consoles cannot be performed from the
engineering environment; those rows are HUMAN actions.

## Repository/history secret scan

A scan of tracked files and history for API keys, tokens, passwords, private keys
and database connection strings found **no committed secret values**. The only
matches are code that READS `ANTHROPIC_API_KEY` and test placeholders (`"x"`).
`.env*` is git-ignored; only the secret-free `.env.staging.example` is tracked.
Result: **CLEAN** — safe to push on the source-control side (push itself remains a
human-authorised action, see the reconciliation doc).

## Register

| Credential category | Environment | Rotation status | Responsible owner | Completion time | Evidence ref | Outstanding action |
| --- | --- | --- | --- | --- | --- | --- |
| PostgreSQL password | demo (Neon ep-morning-bread) | OUTSTANDING | Platform owner | — | — | Rotate in Neon; update DATABASE_URL on demo Vercel project |
| PostgreSQL password | production (Neon ep-shy-bonus) | OUTSTANDING | Platform owner | — | — | Rotate in Neon; update DATABASE_URL on prod Vercel project |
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
