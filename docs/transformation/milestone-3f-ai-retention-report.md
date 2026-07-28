# Milestone 3F — AI Data Retention and Confidentiality Controls — Report

Branch: `ai/milestone-3f` (off `ai/milestone-3e`; not merged, not deployed). All capability flags default OFF. No schema change (no migration).

## Passed

- **Enforces the retention the policy already declared.** Each task's `artifactRetentionDays` is now actually applied. `purgeExpiredArtifacts` deletes AI artifacts older than their per-task window (30–365 days), cascading to their citations. Non-content telemetry (run and usage rows) is intentionally kept, so governance metrics survive while client content does not — the data-minimisation posture the pack requires.
- **Scope-change purging.** `purgeMatterAiData` removes a matter's indexed chunks and derived artifacts within the caller's firm (for a "remove this matter's AI data" request or on archival). `purgeDocumentVersionIndex` drops a version's chunks when it is superseded/withdrawn so its text is no longer retrievable. Both are firm-scoped.
- **Scheduled job.** `GET /api/cron/ai-retention` runs the purge, protected by `CRON_SECRET` (refuses to run unprotected in production) and scheduled daily at 03:00 in `vercel.json`.
- **Governance posture.** The AI Governance Centre now shows retained artifacts, indexed chunks and the oldest artifact date, with a note that content is purged automatically once its retention elapses.
- **Policy helpers.** `retentionDaysForTask` (role-independent) and `allPolicyTasks` support the job.

## Evidence

- `npm run type-check`: clean.
- Targeted lint on changed AI files: clean.
- `npm test`: **491 passed (76 files)**, including 4 new retention tests: per-task retention lookup (30 / 365 / 0-for-unknown), per-task cutoff computation with telemetry left intact, firm-scoped matter purge (chunks + artifacts, every delete carries the firm scope), and firm-scoped document-version index purge.
- `npm run build`: compiled; `/api/cron/ai-retention` present.

## Deferred (by design)

- Automatic invocation of `purgeMatterAiData` / `purgeDocumentVersionIndex` from the matter-archive and document-version lifecycle events (the services exist; wiring them into those flows is a later step).
- Live-provider enablement, text-extraction connector and semantic retrieval (earlier milestones).

## Requires human approval before proceeding

- Applying migrations `20260728100000`, `20260728110000` and `20260728120000` to staging then production.
- Enabling any AI flag; setting `CRON_SECRET` for the retention job.
- Merging `ai/milestone-3a` … `ai/milestone-3f`.

## Not done (intentionally)

- No production migration or deployment. No flags enabled. No merge.

---

**Milestone 3F complete. Stopping here for approval before wiring purge into lifecycle events, live-provider enablement and semantic retrieval.**
