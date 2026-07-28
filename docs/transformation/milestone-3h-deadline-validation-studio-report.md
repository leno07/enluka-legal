# Milestone 3H — Deadline Validation Studio (Court Order to Deadline) — Report

Branch: `ai/milestone-3h` (off `master`, which carries 3A-3G; not merged, not deployed). All capability flags default OFF.

Implements the pack's **Court Order to Deadline** workflow and its governing
principle: *AI extracts candidate obligations, deterministic rules calculate
dates, and a qualified human validates before any key date is created.*

## Passed

- **Deterministic date calculation** (`src/lib/ai/deadlines/date-rules.ts`). Pure, dependency-free. Parses relative expressions ("28 days", "14 working days after service", "7 days before trial"), calculates absolute dates (calendar days, business days skipping weekends, weeks, months with end-of-month clamping), and resolves a candidate's date from a stated absolute date OR a base date plus rule — else returns "unresolved" for a human to set. Every result carries `CALENDAR_RULE_VERSION` so a later rule change never silently alters an existing calculation. v1 limitations (no court-holiday calendar) are surfaced, not hidden.
- **Governed extraction, not calculation.** New executable prompt `deadline_candidates_v1` (task DEADLINE_CANDIDATE, HIGH risk, senior roles, human review). The model extracts the obligation, responsible party, triggering event, verbatim source wording and any stated/relative date — and is instructed NOT to calculate final dates or invent dates. Runs through the full governed pipeline (policy, budget, citation scope, content safety, audit).
- **Deterministic post-processing + persistence.** After extraction, `date-rules` calculates each date deterministically; candidates are stored as `AiDeadlineCandidate` (additive table + `DeadlineCandidateStatus` enum) with status REVIEW_REQUIRED, the calculation basis and rule version, confidence, and the source evidence. Migration `20260728130000_add_ai_deadline_candidates` is CREATE-only. Not applied.
- **Human validation creates the key date — never the model.** `validateDeadlineCandidate` APPROVE creates a key date via the ordinary service (the validator is recorded as the owner/author), with the human's date (edited or the calculated one); it refuses if there is no date. REJECT records a reason. A candidate can be validated once (CONFLICT otherwise). The model has NO path to the `key_dates` table. Cross-firm candidates and matters get a safe 404.
- **APIs + UI.** `POST/GET /api/ai/matters/[matterId]/deadline-candidates` (extract/list, `ai_document_intelligence`, solicitor+), `POST /api/ai/deadline-candidates/[id]/validate` (`ai_actions`, solicitor+). New Deadline Validation Studio page (`/ai/deadlines`) shows each candidate beside its source wording with the calculated date, and Approve (with an editable date) / Reject — per the pack's rule to show atomic candidates beside the source, not one summary. Linked from the Launchpad.

## Evidence

- `npm run type-check`: clean.
- Targeted lint on changed files: clean.
- `npm test`: **515 passed (78 files)**, including 22 new: 13 date-rule tests (parsing, calendar/business/week/month arithmetic, resolution incl. unresolved and holiday-limitation note) and 9 service tests (extraction calculates deterministically and creates no key date; approve creates a key date via the ordinary service and marks EXECUTED; human-edited date wins; refuse approve with no date; reject; re-validate CONFLICT; cross-firm candidate 404; matter-outside-firm 404).
- `npm run build`: compiled; `/ai/deadlines`, `/api/ai/matters/[matterId]/deadline-candidates`, `/api/ai/deadline-candidates/[id]/validate` present.

## Deferred (by design)

- Court-holiday calendars and jurisdiction-specific rules (v1 handles weekends only, surfaced to the validator).
- Automatic extraction on court-order upload (today it is invoked from the Studio).
- Conflict/duplicate detection against existing key dates.

## Requires human approval before proceeding

- Applying migration `20260728130000_add_ai_deadline_candidates` to the AI-enabled environments (demo already has 3A-3F applied; this is one more additive table).
- Merging `ai/milestone-3h`.

## Not done (intentionally)

- No migration applied. No deploy. No merge. A court deadline is never created from model output alone under any configuration.

---

**Milestone 3H complete. Stopping here for approval before court-holiday calendars, upload-triggered extraction and conflict detection.**
