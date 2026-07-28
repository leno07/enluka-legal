# Milestone 3I — Document Intelligence Review — Report

Branch: `ai/milestone-3i` (off `master`, which carries 3A-3H; not merged, not deployed). All capability flags default OFF.

Implements the pack's **DOCUMENT_AI_REVIEW** workflow: convert a clean document
version into individually reviewable atomic candidates; a professional verifies
each beside its source; an accepted candidate becomes a proposal for an ordinary
domain service. The model never mutates domain data.

## Passed

- **Atomic extraction, not a summary.** New executable prompt `document_analysis_v1` (task DOCUMENT_SUMMARY, LOW risk, internal roles, human review) returns typed atomic candidates — party, key fact, obligation, monetary amount, issue, chronology event, task proposal, document classification, metadata suggestion — each with its exact source wording and locator. Runs through the full governed pipeline (policy, budget, citation scope, content safety, audit). Per the pack's UX rule, candidates are shown individually beside the source, not as one block.
- **Additive data model.** `AiDocumentCandidate` (type, label, detail, source wording/locator, confidence) with `AiCandidateType` and `AiCandidateStatus` (REVIEW_REQUIRED -> ACCEPTED/REJECTED/EXECUTED/SUPERSEDED). Migration `20260728140000_add_ai_document_candidates` is CREATE-only; firm-leading indexes. Not applied.
- **Accept becomes a proposal for an ordinary service.** `reviewDocumentCandidate` ACCEPT executes a SAFE action by type: a `DOCUMENT_CLASSIFICATION` updates the document's category via the ordinary service (validated against the real `DocumentCategory` set, firm-scoped through the matter); any other candidate is recorded as an `AI_DERIVED` matter note. The human is the author. REJECT records the decision. A candidate can be reviewed once (CONFLICT otherwise). Cross-firm candidates/documents/matters get a safe 404. The model has no path to domain tables.
- **APIs + UI.** `POST/GET /api/ai/documents/[documentVersionId]/candidates` (analyze/list), `GET /api/ai/matters/[matterId]/indexed-documents` (pick an analysable version), `POST /api/ai/document-candidates/[id]/review`. New Document Intelligence page (`/ai/documents`): pick a matter and an indexed document, analyse, and Accept/Reject each atomic candidate beside its source wording. Linked from the Launchpad.

## Evidence

- `npm run type-check`: clean.
- Targeted lint on changed files: clean.
- `npm test`: **523 passed (79 files)**, including 8 new: extraction creates atomic candidates REVIEW_REQUIRED (no domain write); not-indexed 404; accept-classification updates the category via the ordinary service; accept-other records a matter note; invalid classification rejected; reject; re-review CONFLICT; cross-firm 404.
- `npm run build`: compiled; `/ai/documents` and the three API routes present.

## Deferred (by design)

- Per-type execution for the remaining candidate types (party linking, chronology timeline, task creation) beyond the note/classification actions.
- Bounded parser/segmentation for very large documents (currently uses the indexed chunks).

## Requires human approval before proceeding

- Applying migration `20260728140000_add_ai_document_candidates` to the AI-enabled environments.
- Merging `ai/milestone-3i`.

## Not done (intentionally)

- No migration applied. No deploy. No merge. The model never changes domain data; only a human-accepted candidate does, via an ordinary service.

---

**Milestone 3I complete. Stopping here for approval before per-type execution, and before the next pack workflow (Client Intake & Conflict, or Time/Billing).**
