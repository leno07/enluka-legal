# Milestone 3G — End-to-End Integration and Activation Readiness — Report

Branch: `ai/milestone-3g` (off `ai/milestone-3f`; cumulative — contains 3A–3G; not merged, not deployed). All capability flags default OFF.

## Passed

- **End-to-end integration test.** A single test drives the whole governed pipeline over a shared in-memory store: index a document version -> source-grounded matter summary -> Matter Copilot Q&A -> human approve -> accept as a matter note (ordinary service) -> retention purge. It asserts the invariants across the flow: outputs are source-linked and REVIEW_REQUIRED, the only writes are `ai_*` records plus one human-accepted note, no incidents occur, and expiry purges all artifact content. A second case asserts cross-firm access is refused at retrieval and Copilot.
- **Gap found and fixed by the integration test.** The only executable prompts (`matter_summary`, `matter_questions`) have `allowActionProposal = false`, but 3E gated "save as matter note" on that flag — so the benign save action was unreachable end-to-end. Saving an approved output as a note is benign (it archives human-reviewed text, it is not a domain-changing proposal), so the executor now gates per action: `SAVE_AS_MATTER_NOTE` requires only an APPROVED, firm-scoped artifact with a linked matter. Consequential future actions can still require stricter gates. The review UI offers the save on any approved artifact.
- **Activation runbook.** A consolidated, ordered, gated runbook (`ai-activation-runbook.md`): the three additive migrations in order, required env vars (`CRON_SECRET`; `AI_PROVIDER_MODE=live` + `ANTHROPIC_API_KEY` only for a real model), flag enablement outermost-first, a post-activation smoke test, and the kill switch / rollback path.

## Deferred (deliberately, per the pack's "smallest change" rule)

- Wiring the retention purge services (`purgeMatterAiData`, `purgeDocumentVersionIndex`) into the matter-archive and document-version lifecycle events. The services are ready and firm-scoped; hooking them into working production code paths has no benefit until AI is enabled, so it is best done in the activation change itself rather than speculatively.

## Evidence

- `npm run type-check`: clean.
- Targeted lint on changed files: clean.
- `npm test`: full suite green (see run below), including the new end-to-end pipeline test and the updated action-executor tests.
- `npm run build`: compiled.

## Requires human approval before proceeding

- Merging `ai/milestone-3g` (which carries 3A–3G) to the release branch.
- Applying the three additive migrations to staging then production.
- Enabling any AI flag; setting `CRON_SECRET`; configuring the live provider.

## Not done (intentionally)

- No production migration or deployment. No flags enabled. No merge. No prohibited action is executable under any configuration.

---

**Milestone 3G complete. The Private Matter AI transformation (3A–3G) is integrated and activation-ready. Stopping here for approval to activate (see ai-activation-runbook.md) or to continue with semantic retrieval / a text-extraction connector.**
