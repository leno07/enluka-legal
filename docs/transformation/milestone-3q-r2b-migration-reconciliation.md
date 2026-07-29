# Milestone 3Q-R2B — Migration-History Reconciliation (s.8)

Analysis only. No database was contacted (no DB access; credentials pending
rotation). Production remains read-only. This confirms and carries forward the R1
reconciliation (`milestone-3q-r1-migration-reconciliation.md`); nothing changed.

## Expected order (repository)

3A `_add_private_matter_ai` → 3B `_add_ai_document_chunks` → 3E `_add_matter_notes`
→ 3H `_add_ai_deadline_candidates` → 3I `_add_ai_document_candidates` → 3J
`20260728150000_add_ai_conflict_check` → 3N `20260729120000_add_compliance_domain`
→ 3O `20260730120000_add_sanctions_ingestion` → 3P `20260731120000_add_legal_research`.

## State by environment (from prior records; requires `migrate status` to verify)

| Env | 3A–3J AI | 3N/3O/3P | History |
| --- | --- | --- | --- |
| demo | Applied (`migrate deploy`) | NOT applied | Clean |
| production | Applied via diff+delta | NOT applied | Divergent (manual SQL) |
| staging | — | — | No staging exists |

## `AiTaskType` enum exception

`CONFLICT_PARTIES` was added to production via `ALTER TYPE "AiTaskType" ADD VALUE IF
NOT EXISTS 'CONFLICT_PARTIES'` outside a transaction (Postgres requires it), NOT via
`migrate deploy`. Production's enum MATCHES the repository, but `_prisma_migrations`
may not record the 3J migration as applied.

## Approved remediation (controlled release, human approval + backup)

```
npx prisma migrate status                    # see recorded vs actual
npx prisma migrate resolve --applied 20260728150000_add_ai_conflict_check   # if unrecorded but present
npx prisma migrate deploy                     # apply genuinely-pending 3N/3O/3P
npx prisma migrate status                     # confirm clean history
```

Evidence queries (read-only): `SELECT migration_name, finished_at FROM
_prisma_migrations ORDER BY started_at;`, `SELECT unnest(enum_range(NULL::"AiTaskType"));`,
`SELECT to_regclass('public.compliance_cases'), to_regclass('public.sanctions_source_snapshots'), to_regclass('public.legal_research_memos');`

## Rollback implication

3N/3O/3P are additive (CREATE-only; SQL-safety tested), so rollback drops the new
(empty) objects; a backup is still required. `migrate resolve` changes only the
history table, not data.

## Determination

Reconciliation **PLAN complete**; execution BLOCKED on staging provisioning + a
backup, and production remediation requires separate explicit authorisation. Gate A's
"migration history reconciled" and "3N–3P applied to staging" conditions fail.
