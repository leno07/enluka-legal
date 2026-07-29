# Lexis+ UK — Integration Assessment (Milestone 3P, s.10)

## Status: BLOCKED — contract + unavailable-state adapter only

`LexisUkAdapter` implements the provider contract, declares its capabilities and
supports approved deep links, but performs NO live search (`search()` throws
`PREREQUISITES_MISSING`). `lexis_uk_integration` is OFF. No endpoints are invented;
nothing is scraped. Ordinary Lexis+ access does NOT include API rights.

## A live adapter is implemented only when ALL exist

- approved commercial agreement;
- confirmed UK API capability;
- technical documentation;
- sandbox credentials;
- approved authentication method;
- defined firm entitlement;
- defined user entitlement;
- permitted content scope;
- permitted storage scope;
- permitted AI-analysis scope;
- approved quotation rules.

## Interim behaviour

Where full content retrieval is not licensed, use approved DEEP LINKS (the adapter
builds them) and store only metadata, provider identifiers and controlled excerpts
within the agreed quotation limit — never bulk licensed content.

## Entitlement

Requires both firm and user entitlement. A feature flag never creates an
entitlement; entitlement is data granted by the responsible licence owner.
