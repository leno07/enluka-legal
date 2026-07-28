# Milestone 3J — Client Intake & Conflict (Conflict Check) — Report

Branch: `ai/milestone-3j` (off `master`, which carries 3A-3I; not merged, not deployed). All capability flags default OFF; the feature is gated by `ai_intake`.

Implements the conflict-check part of the pack's CLIENT_INTAKE_AND_CONFLICT
workflow and its rule: *AI may extract names for conflict search; AI may NOT decide
that a conflict is cleared.*

## Passed

- **Deterministic conflict search** (`src/lib/ai/conflict/conflict-search.ts`). Pure. Normalises names (lowercase, strip punctuation, drop corporate/title stop-words, sort tokens) and scores matches EXACT / NORMALISED / PARTIAL with a bounded strength. `findConflicts` scores every extracted name against the firm's existing parties and returns POTENTIAL candidates, strongest first. No legal judgement is encoded.
- **Governed name extraction only.** New executable prompt `conflict_parties_v1` (new task `CONFLICT_PARTIES`, LOW risk, internal roles, human review) extracts party names from enquiry text — instructed explicitly NOT to decide whether a conflict exists. Runs through the full governed pipeline. Names may also be provided directly by staff.
- **Human clears; the AI never does.** `runConflictCheck` loads the firm's existing parties (contacts + matter clients), runs the deterministic search, and persists an `AiConflictCheck` plus `AiConflictCandidate` rows (REVIEW_REQUIRED). `reviewConflictCandidate` lets a human CLEAR / CONFLICT / WAIVE each — confirming or waiving requires a recorded reason. The AI has no path to set an outcome. Single decision per candidate (CONFLICT otherwise); cross-firm candidates get a safe 404.
- **Additive data model.** `AiConflictCheck` + `AiConflictCandidate` + `ConflictCandidateStatus`, and the additive `CONFLICT_PARTIES` value on `AiTaskType`. Migration `20260728150000_add_ai_conflict_check` is additive only (one enum value + one new enum + two new tables). Not applied.
- **APIs + UI.** `POST /api/ai/conflict-checks`, `GET /api/ai/conflict-checks/[checkId]/candidates`, `POST /api/ai/conflict-candidates/[candidateId]/review` (all `ai_intake`, solicitor+). New Intake Conflict Check page (`/ai/conflicts`): paste an enquiry, run the check, and clear or confirm each potential conflict with the match type and strength shown. Linked from the Launchpad when `ai_intake` is on.

## Evidence

- `npm run type-check`: clean.
- Targeted lint on changed files: clean.
- `npm test`: **538 passed (81 files)**, including 15 new: 7 conflict-search tests (normalisation, exact/normalised/partial scoring, no-overlap null, ranked results, de-dup) and 8 service tests (find + persist for provided names; AI extraction from enquiry text; refuse with no input; clear; reason required to confirm; confirm; re-review CONFLICT; cross-firm 404).
- `npm run build`: compiled; `/ai/conflicts` and the three API routes present.

## Deferred (by design)

- The wider intake pipeline (AML/KYC orchestration, engagement pack, portal invitation) — out of scope; those are non-AI or prohibited-autonomous and remain human/ordinary-service driven.
- Fuzzy/phonetic matching beyond token overlap; matching against opposing parties captured as structured data.

## Requires human approval before proceeding

- Applying migration `20260728150000_add_ai_conflict_check` to the AI-enabled environments (note: it adds an enum value — apply the enum change outside a transaction on the divergent prod DB).
- Enabling the `ai_intake` flag where the feature should appear.
- Merging `ai/milestone-3j`.

## Not done (intentionally)

- No migration applied. No flag enabled. No deploy. No merge. The AI never decides a conflict is cleared under any configuration.

---

**Milestone 3J complete. Stopping here for approval before the wider intake pipeline and the next pack workflow (Client Update, or Time/Billing).**
