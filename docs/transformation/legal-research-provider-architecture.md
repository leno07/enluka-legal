# Legal Research Provider Architecture (Milestone 3P, s.5)

Provider-neutral architecture so the research domain never depends on a particular
legal-content vendor.

## Contract

`LegalResearchProvider`: `providerKey`, `providerDisplayName`, `capabilities()`,
`search()`, `getAuthority()`, optional `getCitationTreatment()` and
`buildDeepLink()`. Domain code depends only on this interface; React components
never call provider APIs directly, and the browser never chooses provider
parameters (requests are validated server-side and minimised).

## Declared capabilities

Each provider declares: search, metadata retrieval, full-text retrieval, case law,
legislation, commentary, citator, current awareness, deep linking, local indexing,
AI analysis, quotation word limit, and whether it requires user/firm entitlement.
The workspace only offers what a provider (and the user's entitlement) actually
permits.

## Two independent gates

1. **Workspace capability** — research requires `matter.confidentialContent`, which
   excludes System Administrators.
2. **Provider entitlement** — a firm/user may only use a provider they are licensed
   for (`LegalResearchProviderEntitlement`). A feature flag NEVER creates an
   entitlement.

## Orchestration (research-service)

Runs a query across only entitled + available providers, keeps results SEPARATED by
provider (never merging source provenance), tolerates outages per provider, flags
conflicting duplicates without merging, carries the not-exhaustive notice, and
fails closed for non-research personas.

## Providers registered in 3P

| Provider | Kind | Live? |
| --- | --- | --- |
| Find Case Law | Deterministic fixture (fictional) | Fixture; live route gated by `find_case_law_integration` (OFF) |
| BAILII | Controlled link-out | Link-out only; no search/index/scrape |
| Lexis+ UK | Unavailable-state adapter (deep-link only) | Blocked; `lexis_uk_integration` OFF |
| Westlaw UK | Unavailable-state adapter (deep-link only) | Blocked; `westlaw_uk_integration` OFF |

No provider scrapes, invents endpoints, or builds a bulk external index. Commercial
providers throw `PREREQUISITES_MISSING` on live search and only offer approved deep
links until their prerequisites and entitlements exist.
