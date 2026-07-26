# UAT Plan — Enluka LexSuite Transformation (Milestone 2D, Part P)

## Purpose & scope
Validate the transformation release candidate in **staging** with real
authentication and synthetic data, before any production merge/deploy. UAT covers
milestones 1C, 2A, 2B, 2C1, 2C2A, 2C2B behind feature flags.

## In-scope features
New app shell & sign-in; dashboard; Work Queue; Matters list & Matter Command
Centre; Clients list & Client 360; matter–client linking; Document Workspace
(upload, search, preview, download); malware scanning gate; document versioning
(upload/restore/compare); retention & legal hold; secure sharing (create/resolve/
revoke, rate-limited); async bundle generation; tenant isolation; permissions;
responsive & accessibility behaviour; error handling.

## Out of scope
Deadline intelligence, relationship studio, private matter AI, mobile API/apps,
RLS defence-in-depth (deferred — see `rls-staging-assessment.md`), production
deployment, real client data, legal/regulatory sign-off.

## Roles under test
Administrator, Supervisor, Solicitor, Paralegal (operational), Restricted/read-only.
Fictional staging users only — no real employee/client identities.

## Environment
Staging URL: `https://staging.enlukalexsuite.example` (see inventory). Data is
synthetic. Public share URL: `…/share/document/<token>`.

## Test-data policy
Only fictional firms (Firm A, Firm B), users and documents. The EICAR antivirus
**test file** is used only within the isolated staging scanner workflow — never in
production or shared storage.

## Feature-flag strategy
Enable gradually per Part S, smoke-testing each stage. Record the exact flag state
for every UAT run (a column in `uat-test-cases.md`). Do not enable every flag for
every user automatically.

## Entry criteria
- Staging provisioned; migrations applied & verified; backfills run (dry-run then
  approved apply); malware scanner reachable; rate limiter backed by Redis.
- `npm run test`, `type-check`, `build`, `test:e2e` green on the RC.
- Tenant-isolation staging suite green (`test:security:staging`).

## Exit criteria
- All P1/P2 test cases Pass; no open Critical/High defects.
- Tenant isolation: zero cross-firm leaks.
- Accessibility: no Critical issues; keyboard + 200% zoom usable.
- Sign-off recorded in `uat-sign-off.md` by required roles.

## Defect severity
- **Critical**: data loss, cross-firm leak, auth bypass, infected file served,
  legal-hold bypass.
- **High**: a core flow blocked; incorrect permission behaviour.
- **Medium**: workaround exists; degraded UX.
- **Low**: cosmetic.

## Retest process
Fixed defects are redeployed to staging, retested against the original case, and the
case is updated with the new result + evidence reference.

## Sign-off roles
Product owner, Technical owner, Security owner, Data-protection owner, Legal/
compliance owner (where applicable), Business representative.

## Rollback criteria
Any Critical defect in staging halts the release; apply the rollback plan
(`staging-rollback-rehearsal.md`): flags OFF → app rollback → (if needed) restore.
