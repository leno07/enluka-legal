# Milestone 3Q — Migration Inventory (Gate A, s.3)

Inventory of migrations relevant to Milestones 3J–3P. Live database state cannot be
re-verified from the engineering environment (no DB access; credentials pending
rotation), so demo/production application status is recorded from prior activation
records (project memory) and flagged as requiring `prisma migrate status` against
each environment as a controlled step.

## Migrations

| Migration | Milestone | Adds | Applied demo | Applied prod | History clean | Manual SQL | Blocker |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `20260728100000_add_private_matter_ai` | 3A | AI foundation enums/models | Yes (prior activation) | Yes (prior activation) | Divergent on prod | Prod via diff+delta | Verify with `migrate status` |
| `20260728110000_add_ai_document_chunks` | 3B | AiDocumentChunk | Yes | Yes | Divergent on prod | Prod diff+delta | Verify |
| `20260728120000_add_matter_notes` | 3E | MatterNote | Yes | Yes | Divergent on prod | Prod diff+delta | Verify |
| `20260728130000_add_ai_deadline_candidates` | 3H | Deadline candidates | Yes | Yes | Divergent on prod | Prod diff+delta | Verify |
| `20260728140000_add_ai_document_candidates` | 3I | Document candidates | Yes | Yes | Divergent on prod | Prod diff+delta | Verify |
| `20260728150000_add_ai_conflict_check` | 3J | Conflict check + `AiTaskType` value `CONFLICT_PARTIES` | Yes (`migrate deploy`) | Yes (diff+delta) | **Divergent** | **Yes — `ALTER TYPE "AiTaskType" ADD VALUE 'CONFLICT_PARTIES'` applied outside a transaction** | Enum reconciliation (below) |
| `20260729120000_add_compliance_domain` | 3N | 11 compliance tables + 12 enums | **No** | **No** | n/a (offline) | Offline-generated | Not applied; needs staging |
| `20260730120000_add_sanctions_ingestion` | 3O | 10 sanctions tables + 6 enums | **No** | **No** | n/a (offline) | Offline-generated | Not applied; needs staging |
| `20260731120000_add_legal_research` | 3P | 11 legal-research tables + 3 enums | **No** | **No** | n/a (offline) | Offline-generated | Not applied; needs staging |

Milestone 3M added **no** migration (the workspace layer is derived from existing
data).

## Expected objects (3N–3P, unapplied)

- **3N**: `compliance_cases`, `compliance_subjects`, `compliance_checks`,
  `sanctions_screenings`, `sanctions_match_candidates`, `compliance_decisions`,
  `compliance_information_requests`, `onboarding_cases`, `onboarding_tasks`,
  `provider_check_references`, `compliance_policy_versions` + 12 enums + firm-leading
  indexes.
- **3O**: `sanctions_source_snapshots`, `sanctions_entries`, `sanctions_names`,
  `sanctions_addresses`, `sanctions_identifiers`, `sanctions_regime_links`,
  `sanctions_import_runs`, `sanctions_dataset_diffs`,
  `sanctions_monitoring_subscriptions`, `compliance_holds` + 6 enums + indexes.
- **3P**: `legal_research_queries`, `legal_research_runs`,
  `legal_authority_references`, `legal_research_results`,
  `legal_research_saved_items`, `legal_research_memos`,
  `legal_research_memo_citations`, `legal_research_reviews`,
  `legal_research_provider_entitlements`, `legal_research_requests`,
  `legal_research_audit_events` + 3 enums + indexes.

All three were generated offline via `prisma migrate diff` and verified additive
(CREATE-only, zero destructive) with SQL-safety checks. None create cross-firm
relations. No data backfill is required (all new tables start empty).

## `AiTaskType` enum reconciliation (required)

During the 3J activation, `CONFLICT_PARTIES` was added to the production
`AiTaskType` enum via `ALTER TYPE ... ADD VALUE 'CONFLICT_PARTIES'` executed
outside a transaction (the divergent-prod pattern), NOT through
`prisma migrate deploy`. Production's enum therefore MATCHES the repository, but the
prod migration history relies on this manual exception. Reconciliation requires,
in a controlled release against production: `prisma migrate status`, then
`prisma migrate resolve --applied <migration>` (or a baseline) so the history no
longer depends on an undocumented manual exception. This is a Gate A blocker for
production and must be performed with human approval and a backup.

## Determination

The three offline 3N–3P migrations are **not applied to any environment** and can
only be applied to a provisioned, positively-distinguished staging database
(absent — see the Gate A report). The prod `AiTaskType` history exception is
outstanding. Applying migrations from this environment is refused.
