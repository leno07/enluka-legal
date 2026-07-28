# Milestone 3C — Action Review and Human-in-the-Loop Governance — Report

Branch: `ai/milestone-3c` (off `ai/milestone-3b`; not merged, not deployed). All capability flags default OFF. No schema change (no migration).

## Passed

- **Review service.** `src/lib/ai/review-service.ts` closes the pack's "human review -> ordinary application service -> audit" step:
  - `listPendingReviews` — the firm's queue of `REVIEW_REQUIRED` artifacts.
  - `getArtifactDetail` — an artifact with its sources and provenance (prompt key/version, model, risk, time). Firm-scoped; cross-firm ids get a safe 404.
  - `reviewArtifact` — APPROVE/REJECT with a guarded state transition (only `REVIEW_REQUIRED -> APPROVED/REJECTED`), records the reviewer and time, syncs the run's review state, and audits the decision. Re-reviewing a decided artifact returns `CONFLICT`. A concurrent double-review is prevented by a conditional `updateMany` inside a transaction.
- **APIs.** `GET /api/ai/reviews` (queue), `GET /api/ai/artifacts/[artifactId]` (detail), `POST /api/ai/artifacts/[artifactId]/review` (decision). Gated by `private_matter_ai` and restricted to solicitors and above. New `CONFLICT` error code maps to HTTP 409.
- **UI.** `/ai/reviews` (Action Review): a queue plus an artifact panel showing the AI-generated content, sources, provenance and risk, with Approve/Reject. The Launchpad now links to Action Review with the pending count.
- **Safety.** Approval records a human decision only; it never performs a legal or financial act. The model still never writes domain tables. Prohibited autonomous actions remain impossible.

## Evidence

- `npm run type-check`: clean.
- Targeted lint on changed AI files: clean.
- `npm test`: **465 passed (69 files)**, including 7 new review tests: firm-scoped queue, artifact detail with provenance/citations, cross-firm 404, approve (records reviewer + syncs run + audits), reject, and idempotent re-review (`CONFLICT`).
- `npm run build`: compiled; `/ai/reviews`, `/api/ai/reviews`, `/api/ai/artifacts/[artifactId]`, `/api/ai/artifacts/[artifactId]/review` present.

## Deferred (by design)

- Accepting an approved action *proposal* and executing it via an ordinary, human-triggered application service (still answer/artifact review only in 3C).
- Live-provider execution, text-extraction connector and semantic retrieval (from earlier milestones).

## Requires human approval before proceeding

- Applying migrations `20260728100000` and `20260728110000` to staging then production.
- Enabling any AI flag in any environment.
- Wiring the live provider + extraction connector; live red-team evaluation.
- Merging `ai/milestone-3a`, `ai/milestone-3b`, `ai/milestone-3c`.

## Not done (intentionally)

- No production migration or deployment. No flags enabled. No merge.

---

**Milestone 3C complete. Stopping here for approval before action-proposal execution, live-provider enablement and semantic retrieval.**
