# Legal Research Domain Model (Milestone 3P, s.6)

Minimum additive model for governed research. One offline migration
(`20260731120000_add_legal_research`), not applied to any database.

## Principles

- `firmId` on every tenant-owned record; firm-leading indexes; scalar references
  (no cross-firm relations); optional `matterId`.
- `createdBy` / `reviewedBy`; provider provenance; neutral/official citation.
- No provider credentials; no bulk licensed content; controlled excerpts only.
- AI memos advisory until a human approves.

## Models

| Model | Purpose |
| --- | --- |
| `LegalResearchQuery` | A research question + jurisdiction + filters |
| `LegalResearchRun` | An execution across entitled providers; records providers used, policy version, not-exhaustive flag |
| `LegalAuthorityReference` | A normalised authority: neutral/official citation, court, jurisdiction, type, dates, source URL, deep-link ref, retrievedAt, full-text-access state, citation-treatment state, controlled excerpt, attribution |
| `LegalResearchResult` | Per-provider result envelope (available / unavailable reason / total) |
| `LegalResearchSavedItem` | An authority saved to a matter |
| `LegalResearchMemo` | AI-generated memo: question, jurisdiction, body, limitations, missing sources, unsupported points, prompt/model provenance, review state |
| `LegalResearchMemoCitation` | A memo's cited authority + treatment + quotation provenance |
| `LegalResearchReview` | A human review decision on a memo |
| `LegalResearchProviderEntitlement` | Firm/user entitlement to a provider (a flag never creates this row) |
| `LegalResearchRequest` | A research request with its state-machine state |
| `LegalResearchAuditEvent` | Safe audit metadata for research actions |

## Enums

`ResearchRunStatus`, `ResearchReviewState`, `ResearchRequestState` (the ten request
states).

## Provenance and integrity

Each authority reference preserves the provider key, the provider's authority
identifier, neutral/official citation, source URL and retrieval timestamp. Citation
treatment defaults to `NOT_ASSESSED` and is only advanced by authorised provider
evidence or qualified human review. Excerpts are bounded by the provider quotation
limit; full text is stored only where the licence permits (never for the fixture or
link-out sources).

## Migration safety

Diff old-schema -> new-schema produced 11 CREATE TABLE + 3 CREATE TYPE + indexes,
zero destructive statements. A SQL safety test asserts additive-only and that every
new table is firm-scoped. Not applied to demo or production.
