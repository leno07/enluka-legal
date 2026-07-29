# Milestone 3Q-R2B — Migration Execution Report (s.9)

## Status: NOT EXECUTED — no staging database; execution refused

`prisma migrate deploy` was NOT run. Migrations may only be applied against a
provisioned, positively-distinguished staging database (BLOCKED — staging-health and
backup-restore reports), and only after a demonstrated restore. Demo and production
are not substituted; the staging guard denies their known endpoints.

## Static SQL review (completed)

| Migration | Destructive statements | Result |
| --- | --- | --- |
| `_add_compliance_domain` (3N) | 0 | Additive (CREATE TYPE/TABLE only) |
| `_add_sanctions_ingestion` (3O) | 0 | Additive |
| `_add_legal_research` (3P) | 0 | Additive |

No `DROP TABLE/COLUMN`, `TRUNCATE`, uncontrolled `DELETE`, enum replacement or data
conversion. Firm-leading indexes and scalar references are present (verified by the
SQL-safety tests). No forbidden command (`migrate dev/reset`, `db push`,
`--force-reset`) will be used.

## To execute once staging is provisioned (owner: Platform owner + ENG)

```
# ENLUKA_ENVIRONMENT=staging, ALLOW_STAGING_MIGRATIONS=true, AI_PROVIDER_MODE=fake,
# a fresh staging backup rehearsed:
npx prisma migrate status
npx prisma migrate deploy
npx prisma migrate status
npx prisma validate
npx prisma generate
```

Then verify: compliance/sanctions/legal-research tables exist; AI enums match;
indexes + foreign keys exist; firm-leading indexes exist; existing data readable;
web + workers connect; no drift.

## Determination

Migration execution **BLOCKED** on staging provisioning + rehearsed backup. Gate A's
"3N–3P migrations applied to staging" condition fails.
