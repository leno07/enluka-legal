# Milestone 3Q-R1 — Migration-History Reconciliation (s.8)

Analysis only. No database was contacted (no DB access; credentials pending
rotation). No production migration is executed in 3Q-R1.

## Expected migration order (repository)

`..._add_private_matter_ai` (3A) → `_add_ai_document_chunks` (3B) →
`_add_matter_notes` (3E) → `_add_ai_deadline_candidates` (3H) →
`_add_ai_document_candidates` (3I) → `_add_ai_conflict_check` (3J) →
`_add_compliance_domain` (3N) → `_add_sanctions_ingestion` (3O) →
`_add_legal_research` (3P).

## State by environment (from prior records; requires `migrate status` to verify)

| Environment | AI migrations 3A–3J | 3N/3O/3P | History type |
| --- | --- | --- | --- |
| demo | Applied (`migrate deploy` during activation) | **Not applied** | Clean deploy history |
| production | Applied via diff+delta | **Not applied** | **Divergent** (manual SQL delta) |
| staging | — | — | **No staging exists** |

## Manual exception: `AiTaskType` enum

During the 3J activation, the value `CONFLICT_PARTIES` was added to the production
`AiTaskType` enum with:

```sql
ALTER TYPE "AiTaskType" ADD VALUE IF NOT EXISTS 'CONFLICT_PARTIES';
```

executed OUTSIDE a transaction (Postgres requires enum-value additions to commit
outside a transaction), NOT through `prisma migrate deploy`. Consequence:

- Production's schema MATCHES the repository (`20260728150000_add_ai_conflict_check`
  contains the value), so a future `migrate deploy` of that migration would attempt
  to add an already-present enum value. The migration SQL uses `ADD VALUE IF NOT
  EXISTS`, so re-application is idempotent, but the prod `_prisma_migrations` table
  may not record the migration as applied — a history/state mismatch.

## Approved remediation (to run later, with human approval + backup)

Against each environment, in a controlled release:

1. `npx prisma migrate status` — determine which migrations `_prisma_migrations`
   records as applied.
2. For any migration whose objects genuinely exist but which is unrecorded (e.g. the
   3J conflict migration on production), `npx prisma migrate resolve --applied
   20260728150000_add_ai_conflict_check` to record it WITHOUT re-running SQL.
3. Then `npx prisma migrate deploy` to apply the genuinely-pending 3N/3O/3P
   migrations.
4. `npx prisma migrate status` again to confirm a clean, fully-recorded history.

## Evidence queries (safe, read-only; run during the controlled release)

- `SELECT migration_name, finished_at FROM _prisma_migrations ORDER BY started_at;`
- `SELECT unnest(enum_range(NULL::"AiTaskType"));` — confirm `CONFLICT_PARTIES`.
- `SELECT to_regclass('public.compliance_cases'), to_regclass('public.sanctions_source_snapshots'), to_regclass('public.legal_research_memos');`

## Rollback implication

The 3N/3O/3P migrations are additive (CREATE-only, verified zero destructive), so
rollback is dropping the new (empty) objects. A backup is still required before any
apply. `migrate resolve` changes only the history table, not data.

## Recommendation

Do NOT execute any migration in 3Q-R1. Provision staging, apply 3N/3O/3P there
first, then perform the `migrate resolve` + `migrate deploy` reconciliation against
demo and (with separate explicit production authorisation) production, each with a
fresh backup. This is a Gate A blocker until staging exists.
