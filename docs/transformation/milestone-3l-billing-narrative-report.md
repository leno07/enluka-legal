# Milestone 3L — Time & Billing (Billing Narrative) — Report

Branch: `ai/milestone-3k` (carries 3A-3L; not merged, not deployed). All capability flags default OFF. No schema change.

Implements the AI-support part of the pack's TIME_BILLING_ACCOUNTING workflow: the
AI may draft a proposed billing narrative from authorised facts for finance review.
It may NOT post a ledger, move money or finalise a bill (prohibited autonomous
actions).

## Passed

- **Executable, source-linked billing narrative.** `billing_narrative_v1` is now executable (task BILLING_PROPOSAL, HIGH risk, finance-capable roles, human review). Its output is `{ narrative, basis, citations }`: a plain, defensible narrative built only from authorised facts, with the basis (items of work reflected) and a citation for each source. The prompt is instructed not to invent work, amounts or rates, and not to post any ledger, move money or finalise a bill.
- **Governed and human-gated.** The narrative runs through the full pipeline (policy, budget, citation scope, content safety, audit) as an `AiArtifact` at HIGH risk, and enters Action Review (3C). A finance-capable reviewer approves/rejects; on approval it is saved via the ordinary service (3E). No ledger posting, no money movement, and no finalisation happens from AI output — the model has no path to any financial table.
- **UI.** Available from the Launchpad output selector (Billing narrative), with the explicit note that a billing narrative never posts to a ledger from here.

## Evidence

- `npm run type-check`: clean.
- Targeted lint on changed files: clean.
- New tests (shared file `client-update-billing.test.ts`): a permitted role gets a HIGH-risk, review-required narrative with a basis and citations; a junior role is POLICY_DENIED (finance-capable roles only).
- Included in the full suite run for 3K/3L.

## Deferred (by design)

- Any connection to the ledger/accounting domain (posting a narrative to a time entry or a bill) — that is an ordinary finance service triggered by a human, and remains out of scope here; only the reviewed draft is produced.

## Requires human approval before proceeding

- Enabling execution in an environment (reuses existing AI flags; no schema change).
- Merging the branch.

## Not done (intentionally)

- No ledger posting. No money movement. No finalisation. No deploy. No merge. A billing outcome is never produced from model output alone.

---

**Milestone 3L complete. Stopping here — the pack's defined AI workflows (Launchpad/Copilot, Action Approval, Court-Order-to-Deadline, Document Review, Client Intake & Conflict, Client Update, Time & Billing) are now all implemented.**
