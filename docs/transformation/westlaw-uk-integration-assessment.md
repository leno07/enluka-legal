# Westlaw UK — Integration Assessment (Milestone 3P, s.11)

## Status: BLOCKED — contract + unavailable/deep-link adapter only

`WestlawUkAdapter` implements the provider contract, declares capabilities and
supports deep links where API access is unavailable, but performs NO live search
(`search()` throws `PREREQUISITES_MISSING`). `westlaw_uk_integration` is OFF. No
endpoints are invented; nothing is scraped.

## A live adapter is implemented only under documented, approved terms

- documented and approved integration terms;
- firm and user entitlement checks;
- approved content use;
- approved storage and AI-analysis rules;
- provider provenance;
- deep-link support where API access is unavailable.

## Citation treatment

Citation-treatment information is presented ONLY when returned by an authorised
provider or entered through qualified human review. The adapter returns no
treatment while blocked, so the workspace shows `TREATMENT_UNAVAILABLE` /
`REQUIRES_MANUAL_CHECK` rather than any unsupported "good law" indication.

## Interim behaviour

Deep links only; metadata + controlled excerpts within the agreed quotation limit;
no bulk licensed content stored.
