# Milestone 3Q-R2B — Staging Health Report (s.5, s.6)

Statuses: `OPERATIONAL`, `DEGRADED`, `UNAVAILABLE`, `NOT_CONFIGURED`, `BLOCKED`.

## Environment guard (code) — VERIFIED

The hardened staging guard (`src/lib/staging/environment.ts`, R1) requires
`ENLUKA_ENVIRONMENT=staging` + `ALLOW_STAGING_MIGRATIONS=true`, never trusts
`NODE_ENV` alone, hard-denies the known demo (`ep-morning-bread`) and production
(`ep-shy-bonus`) Neon endpoints plus a configurable `DEMO_HOST_DENYLIST`, and
exposes only masked identifiers via `describeEnvironment`. 16 guard tests pass.

The guard correctly resolves an unconfigured environment to `unknown` and fails
closed — but there is nothing to positively confirm because no staging is provisioned.

## Services

| Service | Status |
| --- | --- |
| Staging PostgreSQL | NOT_CONFIGURED |
| Staging Redis | NOT_CONFIGURED |
| Private object storage | NOT_CONFIGURED |
| Quarantine object storage | NOT_CONFIGURED |
| Persistent worker | NOT_CONFIGURED |
| Scheduler / outbox dispatcher | NOT_CONFIGURED |
| Next.js web (staging) | NOT_CONFIGURED |
| Malware scanner | NOT_CONFIGURED |
| Structured logging | NOT_CONFIGURED |
| Error monitoring | NOT_CONFIGURED |
| Backups | NOT_CONFIGURED |
| Feature-flag resolution (code) | OPERATIONAL (all default OFF) |

## Determination

Staging is **BLOCKED / NOT_CONFIGURED** — it cannot be provisioned from the
engineering environment (no cloud provisioning access). Demo and production must NOT
be substituted; the guard actively prevents targeting them. Gate A's "staging
operational" condition fails. Standing up the mandatory staging services is a
HUMAN/PLATFORM action (action register #10).
