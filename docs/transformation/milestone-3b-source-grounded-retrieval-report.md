# Milestone 3B — Source-Grounded Retrieval and Matter Copilot — Report

Branch: `ai/milestone-3b` (off `ai/milestone-3a`; not merged, not deployed). All capability flags default OFF.

## Passed

- **Retrieval index (additive).** New `ai_document_chunks` table with `firm_id`/`matter_id` and firm-leading indexes; unique `(document_version_id, ordinal)`. Migration `20260728110000_add_ai_document_chunks` is CREATE-only (no ALTER/DROP on existing tables). Not applied to any database.
- **Chunker.** Deterministic, boundary-aware chunking with stable locators and rough token estimates. Pure and dependency-free.
- **Indexing service.** Indexes an ACTIVE document version's extracted text, firm-scoped and idempotent per version (re-index replaces prior chunks in one transaction). Verifies firm ownership first. Text extraction is a pluggable `DocumentTextSource` (deferred connector); the service accepts already-extracted text so index/retrieval work now.
- **Retrieval service.** Pure lexical scorer (`scoreChunks`: term coverage + density) plus `retrieveContext` (firm AND matter scoped, with a defence-in-depth firm re-check on returned rows) and `listRecentChunks` (query-less path for summaries). No external embedding dependency; the `query -> ranked AiContextChunk[]` interface leaves room for vector retrieval later.
- **Matter Copilot.** `matter_questions_v1` is now executable. `copilot-service.ts` runs each turn as a governed `MATTER_QUESTION` run over retrieved context, grouped by an `AiSession`; answers are source-linked and carry `evidenceAvailable` (false with no indexed content — states evidence is unavailable rather than guessing). The model still never writes domain tables and never acts.
- **APIs.** `POST/GET /api/ai/copilot` (ask + history, gated by `ai_matter_copilot`), `POST /api/ai/index` (gated by `ai_document_intelligence`, supervisory role). The summary run path now prefers indexed content, falling back to matter metadata.
- **Governance.** AI Governance Centre gains retrieval-index stats (chunk count, indexed document versions).
- **UI.** Matter Copilot page (`/ai/copilot`, flag-gated): matter picker, conversational Q&A, per-answer AI-generated label, review state, evidence-unavailable badge, sources and provenance with a verify-before-use line.

## Evidence

- `npm run type-check`: clean.
- Targeted lint on all changed AI files: clean.
- `npm test`: **458 passed (68 files)**, including 18 new 3B tests: chunker behaviour, lexical ranking, retrieval firm/matter scoping (and never returning another firm's chunk), indexing firm-ownership/active-version/no-text/idempotency, and Copilot (evidence present vs unavailable, cross-firm matter 404, foreign session refused).
- `npm run build`: compiled; `/ai/copilot`, `/api/ai/copilot`, `/api/ai/index` present.

## Deferred (by design)

- Automated text extraction (download from storage + parse) — pluggable connector.
- Vector/semantic retrieval and re-ranking; background re-indexing on new versions.
- Live provider execution (still the deterministic fake in 3B).
- Copilot action proposals (still answer-only).

## Requires human approval before proceeding

- Applying migrations `20260728100000` and `20260728110000` to staging then production (both additive; review SQL).
- Enabling any AI flag in any environment.
- Wiring the Anthropic adapter and the text-extraction connector; live-provider red-team evaluation.
- Merging `ai/milestone-3a` and `ai/milestone-3b`.

## Not done (intentionally)

- No production migration or deployment. No flags enabled. No merge.

---

**Milestone 3B complete. Stopping here for approval before live-provider enablement, text-extraction connector and semantic retrieval.**
