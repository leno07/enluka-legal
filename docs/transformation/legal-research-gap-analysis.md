# Legal Research — Gap Analysis (Milestone 3P, s.2)

What a governed, entitlement-aware legal-research capability needs, and how 3P
closes each gap. Ranked by the Constitution's decision priorities (confidentiality
and legal control first). 3P builds the governed architecture with a FIXTURE
provider behind default-OFF flags; commercial providers stay blocked pending
approved access.

## Confidentiality, entitlement and licensing

| Gap | 3P closure |
| --- | --- |
| No provider entitlement model | Firm + user entitlement checks; a flag never creates an entitlement; unentitled sources are never returned |
| No licence/copyright controls | Licensing register (per-source permissions/quotation/retention) + copyright policy checks; prefer metadata, deep links, controlled excerpts; record provider policy version per run |
| Matter data could leak to providers | Data-minimisation: only the necessary query terms leave; confidential matter content is never sent by default |
| Research could cross firms/matters | Firm-scoped models + matter-access checks; System Administrators excluded from research content |

## Citation integrity

| Gap | 3P closure |
| --- | --- |
| No citation-treatment concept | Explicit citation states incl. `SUPERSEDED_OR_NEGATIVE_TREATMENT`, `TREATMENT_UNAVAILABLE`, `REQUIRES_MANUAL_CHECK`; never a "good law" badge without authorised citator evidence or qualified review |
| Invented authorities | Neutral-citation format validation; reject unresolved/invented citations; distinguish format validity from legal-treatment validity |
| Duplicate/conflicting metadata | Duplicates identified WITHOUT merging source provenance; conflicts flagged |

## Research workflow and AI

| Gap | 3P closure |
| --- | --- |
| No research workflow | Query → entitlement resolution → per-provider results → human selection → optional AI memo → citation checks → solicitor review → matter link → audit. Never implies exhaustiveness |
| No governed AI memo | `ai_research_memos` (requires `private_matter_ai`): organise/summarise selected authorities into a source-linked draft; never invent cases/citations, never claim exhaustive, never final client advice |
| No research requests | `REQUESTED → ASSIGNED → … → APPROVED/REJECTED → COMPLETED/CANCELLED` states |

## Providers (all fixture or blocked in 3P)

| Provider | 3P status |
| --- | --- |
| Find Case Law | Deterministic FIXTURE adapter; live route requires confirmed official terms; `find_case_law_integration` OFF |
| Lexis+ UK | Contract + unavailable-state only; `lexis_uk_integration` OFF pending commercial + API prerequisites |
| Westlaw UK | Contract + unavailable/deep-link state only; `westlaw_uk_integration` OFF pending approved terms |
| BAILII | Controlled link-out mode only; no scraping, no local index, no bulk content to AI; fixtures for tests |

## Experience

| Gap | 3P closure |
| --- | --- |
| No research workspace | Original Enluka Research Workspace (question/jurisdiction/entitlement/authorities/review), not a generic web search; explicit statuses, no unexplained relevance scores |
| No matter integration | Open research from the Matter Command Centre; save authority to matter; attach approved memo; research history |

## Explicitly NOT done in 3P

Enable any commercial provider; scrape any database; build a bulk external index;
claim exhaustiveness; enable unreviewed client-facing advice; deploy to production;
enable live production AI.
