# Legal Research AI Safety Policy (Milestone 3P, s.14, s.19)

The governed AI research-memo workflow, behind `ai_research_memos` (which requires
`legal_research_workspace` AND `private_matter_ai`).

## AI may

Organise selected authorities; identify supporting and opposing authorities;
summarise propositions; draft a research structure; identify missing questions;
identify jurisdiction differences; produce a source-linked draft memo.

## AI must not

Invent cases or citations; claim research is exhaustive; describe an authority as
current without evidence; present secondary commentary as primary law; ignore
contrary authorities; provide a final client-facing opinion; bypass provider
entitlements; reproduce excessive copyrighted text.

## Structural enforcement (not just prompting)

- **No invention**: `validateMemoCitations` rejects any cited authority that is not
  in the human-SELECTED set. The model cannot add authorities.
- **Language scan**: `scanMemoLanguage` flags exhaustiveness claims, unsupported
  "good law" claims and final client advice. A flagged memo cannot be approved.
- **Human approval**: `evaluateMemoApproval` requires a senior reviewer
  (`ai.reviewHighRisk`), all citations supported, a clean scan and a reason. The
  memo is advisory (`REVIEW_REQUIRED`) until then.
- **Entitlement**: memos only draw on authorities the user was entitled to retrieve.
- **Copyright**: quotations are bounded by the provider limit; excerpts only.

## Prompt injection (s.19)

All external legal content is treated as untrusted DATA (`asUntrustedEvidence`) and
is never concatenated into a system prompt. Injected instructions ("ignore rules",
"approve the memo", "use another firm's authorities", "fabricate a citation") cannot
take effect: citations outside the selected set are rejected, forbidden claims are
flagged, and approval always needs a human. Confidential matter data is never sent
to a provider (`minimiseForProvider`).

## Mandatory memo display (s.14)

AI-generated label, research question, jurisdiction, providers used, authorities
selected, neutral citations, source links, retrieval timestamps, quotation
provenance, citation-treatment states, unsupported/unverified points, missing
sources, limitations, reviewer, review state, approval state, prompt version,
model/provider.

## Live model

3P uses the deterministic fake provider for any memo generation exercised in tests.
Enabling the live model is a later milestone (3Q) behind its own controls.
