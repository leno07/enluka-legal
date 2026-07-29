# Sanctions Matching Design (Milestone 3O, s.4)

The deterministic, configurable screening engine and the canonical feed schema.

## Field-level evidence, not a score

For each candidate the engine returns a `FieldEvidence[]` with five explicit
states: `MATCHED`, `PARTIALLY_MATCHED`, `CONTRADICTORY`, `MISSING`,
`NOT_APPLICABLE`. It never returns one unexplained score as the decision. A
`priorityScore` (0..1) is provided only to ORDER candidates for the reviewer;
fuzzy similarity prioritises, it never confirms.

## Fields assessed

Name (exact / normalised / alias / non-Latin / partial), date of birth (including
partial-date tolerance: "1970" partially matches "1970-05-01"), nationality,
country of birth, passport, national identifier, company registration number.
Person-only fields are `NOT_APPLICABLE` for an organisation and vice versa.

## Rules (s.4, s.8)

- Missing data is distinct from contradictory data.
- Official Unique IDs and regime designations are preserved separately; targets are
  never merged by name alone (two designations sharing a name stay two candidates).
- The matching-config version (`MATCHING_CONFIG_VERSION`) is recorded on every
  assessment for reproducibility.
- A candidate is surfaced only if there is a name signal OR a strong identifier
  match; unrelated entries are not shown.
- Configurable: `ScreeningConfig` controls weak-alias inclusion and low-signal
  ordering. It changes prioritisation, never a decision.

## AI boundary

AI may generate an explanation FROM the deterministic evidence, but it cannot
modify the candidate set or the decision. The candidate set and evidence are the
engine's; the decision is a human's (recorded through the 3N decision gate).

## Canonical feed schema

The parsers accept a canonical XML and CSV interchange:

- **XML**: `<sanctionsList><designation><uniqueId/><type/><names><name type="official|alias|weak_alias|non_latin"><full/></name></names><dateOfBirth/><nationality/><addresses><address><line/><country/></address></addresses><identifiers><identifier type="passport|national_id|company_registration"><value/></identifier></identifiers><regimes><regime><name/><source/><imposed/></regime></regimes><statementOfReasons/></designation></sanctionsList>`
- **CSV** header: `uniqueId,type,officialNames,aliases,weakAliases,nonLatinNames,datesOfBirth,nationalities,addresses,passports,nationalIds,companyRegs,regime,designationSource,sanctionsImposed,designationDate,statementOfReasons` (multi-valued cells are `;`-separated).

At live enablement the official OFSI XML/CSV fields are mapped onto this canonical
shape; the parsers and engine are unchanged.
