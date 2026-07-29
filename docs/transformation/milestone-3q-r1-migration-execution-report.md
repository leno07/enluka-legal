# Milestone 3Q-R1 — Migration Execution Report (s.9)

## Status: NOT EXECUTED — no staging database; execution refused

`prisma migrate deploy` was NOT run. Migrations may only be applied against a
provisioned, positively-distinguished staging database (BLOCKED — see the staging
health and backup-restore reports), and only after a demonstrated restore. Demo and
production must not be substituted; the staging guard actively denies their known
endpoints.

## Pre-execution SQL review (completed, static)

The three unapplied migrations were reviewed for destructive statements:

| Migration | DROP TABLE | DROP COLUMN | TRUNCATE | unbounded DELETE | enum replacement | Result |
| --- | --- | --- | --- | --- | --- | --- |
| `_add_compliance_domain` (3N) | 0 | 0 | 0 | 0 | 0 (CREATE TYPE only) | Additive |
| `_add_sanctions_ingestion` (3O) | 0 | 0 | 0 | 0 | 0 | Additive |
| `_add_legal_research` (3P) | 0 | 0 | 0 | 0 | 0 | Additive |

All three are CREATE-only (verified previously by SQL-safety tests). No forbidden
command (`migrate dev`, `migrate reset`, `db push`, `--force-reset`) will be used;
the intended commands are `migrate status` → `migrate deploy` → `migrate status` →
`validate` → `generate`, against staging only.

## To execute once staging is provisioned (owner: Platform owner + ENG)

```
# with ENLUKA_ENVIRONMENT=staging, ALLOW_STAGING_MIGRATIONS=true, AI_PROVIDER_MODE=fake,
# and a fresh staging backup rehearsed:
npx prisma migrate status
npx prisma migrate deploy
npx prisma migrate status
npx prisma validate
npx prisma generate
```

Then verify: compliance/sanctions/legal-research tables exist; AI enums match the
schema; indexes and foreign keys exist; firm-leading indexes exist; existing data
readable; no drift.

## Determination

Migration execution **BLOCKED** on staging provisioning + rehearsed backup. Gate A's
"3N–3P migrations applied to staging" condition fails.
