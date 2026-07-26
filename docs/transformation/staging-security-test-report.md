# Staging Security Test Report (Milestone 2D, Parts K & O)

> **Execution status: MIXED.** Application-layer tenant isolation is **evidenced by
> unit tests** (executed) and by an **API-level staging suite** (implemented,
> skips until staging is live). Browser-level and live cross-firm probing are
> **BLOCKED** until staging is provisioned. No confidential values are recorded.

## Tenant-isolation matrix (Part K)
Two fictional firms (Firm A, Firm B). A Firm A actor must NOT be able to perform any
row below against Firm B. Each is enforced by firm-scoped queries returning a **safe
404** (no existence disclosure).

| Attempt (Firm A → Firm B) | Enforcement point | Unit evidence | Staging API test |
|---|---|---|---|
| Read matter | `buildMatterCommandCentre` firm filter | ✓ (mcc build test) | `tenant-isolation.staging` |
| Read contact / Client 360 | `buildClient360` firm filter | ✓ (client-360 build test) | ✓ |
| Read document | `buildDocumentDetail` firm filter | ✓ (detail test) | ✓ |
| Preview/download file | `resolveDocumentForDownload` firm filter | ✓ (detail test) | ✓ |
| Read document versions | `listVersions` firm filter | ✓ (versions test) | ✓ |
| Set retention | `updateRetention` ownership check | ✓ (retention test) | pending fixture |
| Set legal hold | `applyLegalHold` ownership check | ✓ (retention test) | pending fixture |
| Create share | `createShare` ownership check | ✓ (sharing test) | pending fixture |
| Revoke share | `revokeShare` firm-scoped updateMany | ✓ (sharing test) | pending fixture |
| Read Work Queue items | firm-scoped queries | ✓ (existing 2A tests) | pending fixture |
| Access bundles | firm-scoped via matter | ✓ (existing tests) | pending fixture |
| Link Firm B contact to Firm A matter | `linkMatterToContact` dual-firm check | ✓ (repository test) | pending fixture |
| Guessed id existence probe | safe 404 everywhere | ✓ | ✓ |

Run the API suite once staging + fixtures exist:
`npm run test:security:staging` (needs `STAGING_FIRM_A_TOKEN`,
`STAGING_FIRM_B_MATTER_ID`, `STAGING_FIRM_B_DOCUMENT_ID`).

## Secure-sharing security (2C2B + 2D)
- 256-bit tokens; **only the SHA-256 hash stored**; raw token shown once. (unit ✓)
- Public resolution: generic failure for invalid/expired/revoked/limit/hold — no
  existence disclosure. (unit ✓)
- **Rate limiting (2D)**: public resolution is throttled by a hash-prefix + hashed
  client signal key (never a raw token); fails open on limiter outage. (unit ✓)
- `noindex`/`no-store` headers; attachment-only signed URLs (5 min). (code ✓)

## Malware scanning (2D)
- Objects are not served unless CLEAN/SKIPPED when scanning is enabled; PENDING/
  INFECTED/ERROR are blocked (fail closed). Scanner timeout/error → ERROR. (unit ✓)
- EICAR-style infected detection maps to INFECTED and is quarantined. (unit ✓ via
  injected verdict; live EICAR test to run in the isolated staging scanner only.)

## Logging restrictions (Part O) — verified in code
Logs/audit must never contain: raw tokens, signed URLs, storage keys, document
content, client contact details, passwords, cookies, access/refresh tokens.
`src/lib/audit.ts` records minimal metadata only; the public share route logs a
share id (not a token); rate-limit keys use hash prefixes.

## Monitoring & alerts (Part O) — to configure in staging
Signals: web health, worker health, outbox backlog, queue failures, bundle failures,
malware-scan failures, upload-completion failures, secure-share rate-limit triggers,
repeated invalid public-share access, migration failure, storage failure, auth
failure rate, cross-firm access denials. Staging thresholds are defined in
`staging-performance-report.md` (Resilience) and the release gates. Production alerts
are **not** configured in this milestone.

## Blocked / deferred
- Live browser-level cross-firm testing (needs staging + Playwright auth against
  real users) — BLOCKED.
- RLS defence-in-depth — DEFERRED (see `rls-staging-assessment.md`).
- Live EICAR scan through the real scanner — BLOCKED (scanner not provisioned).
