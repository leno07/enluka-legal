# Milestone 3Q-R1 — Staging Health Report (s.5, s.6)

Statuses: `OPERATIONAL`, `DEGRADED`, `UNAVAILABLE`, `NOT_CONFIGURED`, `BLOCKED`.

## Environment identification

The staging **guard** (`src/lib/staging/environment.ts`) is present and hardened
(s.5): it requires `ENLUKA_ENVIRONMENT=staging` + `ALLOW_STAGING_MIGRATIONS=true`,
never trusts `NODE_ENV` alone, and hard-denies the known demo (`ep-morning-bread`)
and production (`ep-shy-bonus`) Neon endpoints plus a configurable demo denylist.
`describeEnvironment` reports masked identifiers only.

However, no staging environment is provisioned, so the guard has nothing positive
to confirm. It correctly resolves an unconfigured environment to `unknown` and
refuses staging operations (fail-closed).

## Service status

| Service | Status | Note |
| --- | --- | --- |
| PostgreSQL (staging) | NOT_CONFIGURED | No staging DB provisioned |
| Redis | NOT_CONFIGURED | Never provisioned (demo/prod have none either) |
| Private object storage | NOT_CONFIGURED | Never provisioned |
| Quarantine object storage | NOT_CONFIGURED | Never provisioned |
| Persistent worker | NOT_CONFIGURED | No staging deployment |
| Scheduler / outbox dispatcher | NOT_CONFIGURED | No staging deployment |
| Next.js web deployment (staging) | NOT_CONFIGURED | No staging deployment |
| Malware scanner | NOT_CONFIGURED | Never provisioned |
| Structured logging | NOT_CONFIGURED | No staging platform |
| Error monitoring | NOT_CONFIGURED | See monitoring report |
| Backup facility | NOT_CONFIGURED | See backup-restore report |
| Environment-specific flags | OPERATIONAL (code) | Flag system supports per-env vars; all default OFF |

## Determination

Staging is **NOT_CONFIGURED / BLOCKED**. It cannot be provisioned from the
engineering environment (no cloud provisioning access). Standing up the mandatory
staging services is a HUMAN/PLATFORM action (action register #10). Until then, no
staging health can be OPERATIONAL, so Gate A's "staging operational" condition
fails. Demo and production must NOT be substituted (the guard actively prevents
targeting them).
