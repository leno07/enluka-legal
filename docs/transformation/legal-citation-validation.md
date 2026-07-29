# Legal Citation Validation (Milestone 3P, s.15)

Citation states and the rules that assign them. Format validity is kept distinct
from legal-treatment validity.

## States

`VERIFIED_BY_LICENSED_PROVIDER`, `PRIMARY_SOURCE_LOCATED`, `REQUIRES_MANUAL_CHECK`,
`TREATMENT_UNAVAILABLE`, `SUPERSEDED_OR_NEGATIVE_TREATMENT`, `NOT_ASSESSED`,
`INVALID_OR_UNRESOLVED`.

## Rules

- **Format vs treatment**: `isValidNeutralCitationFormat` validates the neutral-
  citation FORMAT (e.g. `[2020] UKSC 1`, `[2018] EWHC 456 (Ch)`). It says nothing
  about legal treatment.
- **Reject invention**: an unlocated citation is `INVALID_OR_UNRESOLVED` — invented
  authorities are refused.
- **Refuse inaccessible sources**: a located authority the user is not entitled to
  access becomes `REQUIRES_MANUAL_CHECK`, never a positive state.
- **No "good law" without evidence**: `mayClaimGoodLaw` is true ONLY for
  `VERIFIED_BY_LICENSED_PROVIDER`; qualified human review may record a treatment.
  No "good law" badge is shown for any other state.
- **Jurisdiction mismatch**: flagged when the authority's jurisdiction differs from
  the research target.
- **Conflicting duplicates**: `findConflictingDuplicates` surfaces the same citation
  with differing court/date across providers — flagged, never silently merged.
- **Treatment provenance**: a treatment is only shown with provider citator
  provenance or qualified human review; `TREATMENT_UNAVAILABLE` triggers a manual
  check.

## Precedence

Qualified human review > authorised provider citator > (otherwise)
`TREATMENT_UNAVAILABLE`. An unlocated or inaccessible citation never reaches a
positive state.

## Status in 3P

Implemented and tested (format validation, invented rejection, inaccessible refusal,
no-good-law, jurisdiction mismatch, conflicting duplicates). Live citator evidence
arrives only from an authorised commercial provider (currently blocked).
