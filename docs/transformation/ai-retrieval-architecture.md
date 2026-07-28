# Source-Grounded Retrieval — Architecture (Milestone 3B)

## Purpose

Ground AI answers in a matter's own documents. Extracted document text is indexed
into permission-filtered chunks; a query retrieves the most relevant chunks, which
become the authorised context for a governed run. Every answer cites the chunks it
used, or states that evidence is unavailable.

## Data

`ai_document_chunks` (additive): `firm_id`, `matter_id`, `document_id`,
`document_version_id`, `ordinal`, `locator`, `text`, `token_estimate`,
`indexed_at`. Firm-leading indexes; unique `(document_version_id, ordinal)`.

## Modules (`src/lib/ai/retrieval/`)

| File | Responsibility |
| --- | --- |
| `chunker.ts` | Deterministic, boundary-aware chunking with stable locators. Pure. |
| `indexing-service.ts` | Indexes an ACTIVE version's extracted text, firm-scoped, idempotent per version. Text extraction is a pluggable `DocumentTextSource` (deferred connector). |
| `retrieval-service.ts` | `scoreChunks` (pure lexical ranking), `retrieveContext` (firm + matter scoped, defence-in-depth firm re-check), `listRecentChunks` (query-less, for summaries). |

## Retrieval method

Lexical term-overlap ranking (coverage + density), no external embedding
dependency. The interface is `query -> ranked AiContextChunk[]`; a later milestone
can swap in vector/semantic retrieval behind the same interface without changing
callers. A `FETCH_CAP` bounds how many chunks are scored per query.

## Permission model

- Indexing verifies the document version belongs to the caller's firm before
  writing anything.
- Retrieval filters by `firm_id` AND `matter_id`, then re-filters returned rows to
  the caller's firm (defence in depth) before they can become AI context.
- Retrieved chunks flow through the same run pipeline as any other context: policy,
  budget, citation-scope validation and human review still apply.

## Matter Copilot

`copilot-service.ts` runs each turn as a `MATTER_QUESTION` run over retrieved
context, grouped by an `AiSession`. Answers are source-linked and carry an
`evidenceAvailable` flag; with no indexed content the Copilot states the evidence
is unavailable rather than guessing. The model never acts.

## Deferred

- Automated text extraction (download from storage + parse) — pluggable connector.
- Vector/semantic retrieval and re-ranking.
- Background re-indexing on new document versions.
- Live provider execution (still the deterministic fake in 3B).
