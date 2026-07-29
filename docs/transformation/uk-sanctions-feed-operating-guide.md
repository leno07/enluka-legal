# UK Sanctions Feed — Operating Guide (Milestone 3O, s.3, s.11)

How the UK sanctions ingestion pipeline is operated. In 3O the pipeline and
parsers run against fixtures; the LIVE feed fetch is disabled and doubly gated.

## Entry gates (must all hold before live ingestion)

Live ingestion is blocked until, at minimum: a confirmed official UK Sanctions
List source (URL, format, refresh cadence, licence); a provisioned non-production
staging environment (PostgreSQL, Redis, private storage); approved data-handling
arrangements; and compliance-owner participation. These were NOT available when 3O
was built, so only the fixture pipeline is exercised.

## Double gate for live fetch

1. **Feature flag** `uk_sanctions_ingestion` (default OFF, server-only, requires
   `uk_sanctions_screening`).
2. **Environment guard** (`environment-guard.ts`): permits live fetch only when the
   flag is on AND the environment is non-production AND `SANCTIONS_SOURCE_URL` is
   set AND its host is on `SANCTIONS_SOURCE_ALLOWLIST` over HTTPS. Any missing or
   ambiguous condition fails closed. An undeclared environment is treated as
   production (blocked).

## Pipeline flow

```
fetch (guarded) -> content-type validation -> checksum (sha256) -> parse (XML/CSV)
-> normalise -> internal consistency -> diff vs previous -> STAGE
-> (separate) atomic activation -> trigger monitoring
```

- **Guarded fetch**: bounded 30s timeout, 64 MiB size cap, manual redirects with an
  allow-listed redirect chain, partial-download detection. No confidential firm
  data is ever sent to the source.
- **Staging, not silent activation**: `stageSnapshot` produces STAGED or REJECTED
  (with a structured error category). An invalid snapshot is NEVER activated;
  `activateStagedSnapshot` refuses a REJECTED snapshot and the last known good
  snapshot stays ACTIVE.
- **Atomic activation**: only a STAGED snapshot activates; activation is a single
  explicit step.
- **Provenance**: every snapshot records source, URL, retrievedAt, official
  lastUpdated, checksum, content type, parser version, schema version, record
  count and previous-snapshot link.

## Formats

Canonical XML and CSV are parsed today (see `sanctions-matching-design.md` for the
schema). At live enablement, `UKSanctionsListFeedAdapter` maps the confirmed
official OFSI fields onto the same canonical shape; that field mapping is completed
once the source schema is confirmed. No undocumented API is assumed.

## Error categories

`UNSUPPORTED_CONTENT_TYPE`, `EMPTY`, `MALFORMED_XML`, `MALFORMED_CSV`,
`MISSING_FIELD`, `CONSISTENCY_FAILURE` (incl. duplicate Unique IDs),
`CHECKSUM_MISMATCH`, and fetch-time `TOO_LARGE`, `PARTIAL_DOWNLOAD`,
`REDIRECT_NOT_ALLOWED`, `TOO_MANY_REDIRECTS`, `FETCH_FAILED`.

## Rollback

Because activation is separate and refuses invalid snapshots, rollback is implicit:
the previous ACTIVE snapshot is retained until a valid replacement is explicitly
activated. Snapshot status transitions (PENDING/VALIDATING/STAGED/ACTIVE/REJECTED/
SUPERSEDED) are recorded on `SanctionsSourceSnapshot`.

## Staging UAT (prepared, not executed)

UAT must run in the provisioned staging environment with FICTIONAL subjects and
controlled test data only (no real clients unless explicitly authorised), with
compliance-owner sign-off. See `milestone-3o-report.md` for the UAT checklist.
