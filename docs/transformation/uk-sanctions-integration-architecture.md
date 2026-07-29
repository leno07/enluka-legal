# UK Sanctions Integration Architecture (Milestone 3N, s.7, s.8)

Provider-neutral architecture for consuming and matching against the UK Sanctions
List, implemented with a deterministic FIXTURE in 3N. No live source is connected
and no public API is assumed.

## Layers

```
SanctionsSourceAdapter (contract)
  fetchLatestSnapshot -> SanctionsSourceSnapshot (provenance + integrity metadata)
  validateSnapshot    -> SanctionsSnapshotValidation (VALIDATED / PARTIAL / REJECTED)
  parseSnapshot       -> NormalisedSanctionsEntry[]  (separate Unique IDs + regimes)
        |
        v
  matching (pure)     -> per-candidate matching / contradictory / MISSING fields
        |                 + name-similarity SIGNAL (never a decision)
        v
  policies            -> system status (POTENTIAL_MATCH / NO_POTENTIAL_MATCH / ERROR / STALE)
        |                 never CLEARED / CONFIRMED (human-only)
        v
  view-models         -> Sanctions Review Studio panels (capability-gated)
        |
        v
  human decision      -> immutable ComplianceDecision (reviewer + reason + versions)
```

## Snapshot metadata (s.7)

source, source URL, retrievedAt, official lastUpdated, checksum, content type,
parser version, schema version, record count, validation result, import status,
error category, previous snapshot. This makes stale, partial, poisoned or
duplicate-ID datasets detectable BEFORE they are used.

## Providers

- `FixtureSanctionsSourceAdapter` — deterministic, fictional data (no live UK
  entries), with checksum tamper detection and duplicate-ID rejection.
- `UKSanctionsListFeedAdapter` — defined for the official machine-readable formats
  (`application/xml`, `text/csv`) but throws in 3N; 3O implements it behind
  `uk_sanctions_screening`. It invents no endpoints.

## Matching rules (s.8)

Exact/alias/normalised/partial name handling; person vs organisation; DOB
(including partial) and nationality; passports, national identifiers and company
registration numbers; associated organisations. Rules: fuzzy name similarity is a
signal, not proof; missing data is distinct from contradictory data; official
Unique IDs and regime designations are preserved separately; targets are never
merged by name alone; the matching-rules version is stored on every assessment.

## What 3N does NOT do

Consume the live UK Sanctions List, perform live screening, or make any sanctions
decision. Those require Milestone 3O, the live flags (OFF), and confirmation of the
official source, format and refresh cadence.
