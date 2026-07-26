# Pull Request — Enluka LexSuite transformation — staging release candidate

> **Prepared, NOT merged.** Target: `master` (this repo's default branch; the
> feature branch is local-only and not yet pushed). Do not merge without human UAT
> approval and explicit authorisation. To publish and open it:
> `git push -u origin feature/enluka-legal-transformation && gh pr create --base
> master --head feature/enluka-legal-transformation --title "Enluka LexSuite
> transformation — staging release candidate" --body-file
> docs/transformation/pull-request-staging-rc.md`. A release-candidate tag
> `staging-rc-2d` marks this commit.

## Summary
The transformation release candidate: new app shell, Work Queue, Matter Command
Centre, Client 360, Document Workspace, document versioning/comparison, retention &
legal hold, secure sharing, async bundles, plus Milestone 2D staging readiness
(environment guard, malware scanning, share rate limiting, staging test harness) and
the full staging/UAT documentation pack. All behind feature flags (default OFF).

## Commit range
`eebfe2c..HEAD` on `feature/enluka-legal-transformation` (milestones 2C2A → 2D).

## Schema changes
Additive only. 2C2B: `document_versions`, `document_retention`, `document_shares` +
enums. 2D: `document_versions.scan_status/scan_reference/scanned_at` +
`DocumentScanStatus` enum (default `SKIPPED`). No existing column changed/removed.

## Migration order
`init → add_transactional_outbox → add_contact_foundation →
add_document_lifecycle_controls → add_document_scan_status`.

## Backfill order
1. `backfill:matter-contacts` (dry-run → approved apply, per staging firm).
2. `backfill:document-versions` (dry-run → approved apply, per staging firm).
Both are staging-guarded (fail closed unless `ENLUKA_ENVIRONMENT=staging` +
`ALLOW_STAGING_MIGRATIONS=true` + no production host).

## Infrastructure requirements
Postgres (TLS), Redis (private), private object storage (public access blocked),
separate persistent worker, malware scanner (ClamAV/approved API), log sink + error
tracking. See `staging-deployment-guide.md`.

## Feature flags
All default OFF. Enable gradually per Part S. Keep `deadline_intelligence`,
`relationship_studio`, `private_matter_ai`, `mobile_api_v1` OFF.

## Test results
Unit **395 passed**; e2e **17 passed**; type-check ✅; build ✅; coverage Stmts 28.82%
/ Branches 69.63% / Funcs 53.84%; lint 110 errors + 33 warnings (baseline, zero added
by the transformation; legacy debt tracked).

## UAT status
Pack complete; **not executed** (staging pending). See `uat-*` docs.

## Known limitations
Staging not provisioned in the authoring environment; RLS deferred (2E-RLS);
in-memory rate-limit default (Redis required for prod); malware scanner fail-closed
until provisioned; legacy lint errors in `src/app/api` outstanding.

## Security controls
Tenant isolation (app layer, tested); hash-only share tokens + generic public
responses + rate limiting; malware fail-closed gate; legal-hold destruction block;
short-lived signed URLs; no secrets/keys/tokens in logs.

## Rollback plan
Flags OFF → app rollback → (if needed) restore backup into a separate DB. Share kill
switch = `FEATURE_DOCUMENT_SECURE_SHARING=off`. See `staging-rollback-rehearsal.md`.

## Production enablement plan
After staging validation + UAT sign-off + COLP/DPO approvals + Redis-backed rate
limiting + live scanner + legacy-lint remediation: enable flags gradually in prod.

## Required human approvals
Product, Technical, Security, Data-protection, Legal/compliance (as applicable),
Business (see `uat-sign-off.md`). **Do not deploy production or enable production
flags without them.**
