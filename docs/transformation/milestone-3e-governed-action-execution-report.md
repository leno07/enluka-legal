# Milestone 3E — Governed Action Execution — Report

Branch: `ai/milestone-3e` (off `ai/milestone-3d`; not merged, not deployed). All capability flags default OFF.

## Passed

- **Completes the governed pipeline.** 3C let a human approve an artifact; 3E lets a human ACCEPT an approved artifact and an ordinary application service performs a SAFE, allow-listed effect: `human review -> ordinary application service -> audit`. The model never executes anything.
- **Safety by allow-list.** The action executor recognises exactly one action, `SAVE_AS_MATTER_NOTE`. Prohibited autonomous actions (create a deadline, move money, post a ledger, submit a filing, destroy a document, clear a conflict, change consent, send external advice) have NO implementation and are structurally impossible — an unknown OR prohibited action type is refused before anything happens.
- **Gates before any write.** Accept requires: allow-listed action, artifact in the caller's firm (safe 404 otherwise), artifact `APPROVED` (else CONFLICT), the task's policy permits an action proposal (else FORBIDDEN), and a linked matter that belongs to the firm. Only then does the ordinary `createMatterNote` service write.
- **Additive data model.** New `matter_notes` table + `NoteSource` enum (MANUAL / AI_DERIVED). Migration `20260728120000_add_matter_notes` is CREATE-only; firm-leading indexes. Not applied to any database.
- **API + UI.** `POST /api/ai/artifacts/[artifactId]/accept` (gated by `ai_actions`, solicitor+). The Action Review page now, for an APPROVED artifact whose task permits a proposal, offers "Save as matter note"; informational-only results say so and offer no action. The artifact detail exposes `allowActionProposal` and `matterId`.
- **Audit.** Accepting records an audit entry (`CREATE` / `MatterNote`) noting it came via an AI action, the action type and the source artifact. The AI-derived note carries `source=AI_DERIVED` and a back-reference to the artifact.

## Evidence

- `npm run type-check`: clean.
- Targeted lint on changed AI files: clean.
- `npm test`: **487 passed (75 files)**, including 8 new action-executor tests: allow-list (only SAVE_AS_MATTER_NOTE), save-as-note happy path (writes an AI_DERIVED note), prohibited action refused (CREATE_DEADLINE), unknown action refused, not-approved refused (CONFLICT), policy-disallows-proposal refused (MATTER_SUMMARY), cross-firm 404, and matter-outside-firm refused.
- `npm run build`: compiled; `/api/ai/artifacts/[artifactId]/accept` present.

## Deferred (by design)

- Additional safe action types (e.g. draft a client message record) behind the same allow-list.
- Live-provider enablement, text-extraction connector and semantic retrieval (earlier milestones).

## Requires human approval before proceeding

- Applying migrations `20260728100000`, `20260728110000` and `20260728120000` to staging then production.
- Enabling any AI flag (including `ai_actions`) in any environment.
- Merging `ai/milestone-3a` … `ai/milestone-3e`.

## Not done (intentionally)

- No production migration or deployment. No flags enabled. No merge. No prohibited action is executable under any configuration.

---

**Milestone 3E complete. Stopping here for approval before further safe action types, live-provider enablement and semantic retrieval.**
