# Legal Research Workspace — Design (Milestone 3P, s.7, s.8, s.20)

An original Enluka research workspace, not a generic web search.

## Who and what

- **User**: authorised legal professional (persona SOLICITOR / PARALEGAL /
  PRACTICE_ADMIN — holders of `matter.confidentialContent`). System
  Administrators are excluded (s.16).
- **Primary question**: which authorities support or contradict my proposition,
  in the right jurisdiction, from sources I am entitled to use, and have they been
  verified?

## Navigation

Research Home, Search Authorities, Saved Research, Research Memos, Authorities by
Matter, Current Awareness, Provider Access, Research Requests, Citation Review.

## Screen contract

- **Data sources**: entitlement-filtered providers via the provider-neutral
  contract; firm/matter-scoped saved items, memos and requests. Never confidential
  matter content to a provider.
- **Permissions**: research use requires `matter.confidentialContent`; memo request
  requires `ai.prepare`; memo approval requires `ai.reviewHighRisk`.
- **AI**: governed research memos (behind `ai_research_memos` + `private_matter_ai`).
- **Human review**: every memo is REVIEW_REQUIRED until a senior reviewer approves.
- **Audit**: research runs, saves, memo generation, reviews and requests.

## Search experience (s.8)

Validated filters: jurisdiction, court/tribunal, decision date/range, neutral
citation, legislation reference, practice area, provider, matter, terms, authority
type, review state. Every result shows provider, title, neutral/official citation,
jurisdiction, court, decision date, authority type, source link, retrievedAt,
entitlement state, full-text-access state, citation-treatment state, saved state
and review state. There is **no unsupported "good law" badge** and no unexplained
relevance score.

## Layout (s.20)

- **Left**: question, jurisdiction, filters, providers, matter context.
- **Centre**: search results, selected authorities, supporting/opposing sources,
  saved items.
- **Right**: citation status, provider entitlement, review notes, memo actions,
  evidence and limitations.

Explicit statuses and realistic legal terminology; no chatbot bubbles, no generic
equal-sized result cards, no authority ranking by unexplained score.

## Status in 3P

The workspace view-model layer, orchestration and provider architecture are
implemented and tested behind default-OFF flags. Finished Next.js pages are
deferred (as in prior milestones); the design here is the specification for them.
