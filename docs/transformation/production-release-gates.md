# Production Release Gates (Milestone 2D, Part Q)

Status values: **Not started · In review · Approved · Rejected · Not applicable**.
This is a checklist for **human** owners; nothing here claims legal compliance,
SRA approval or full UK GDPR compliance.

## Compliance & policy gates
| Gate | Owner | Status | Notes |
|---|---|---|---|
| Retention schedule approved | COLP / DPO | Not started | Software stores metadata only; periods must be firm-approved |
| Destruction process approved | COLP / DPO | Not started | No automated destruction; manual, audited, hold-aware |
| Legal-hold procedure approved | COLP | Not started | Enforced in code; procedure/scope is a legal decision |
| Secure-share policy approved | COLP / DPO | Not started | Approved channel + recipient handling |
| Malware-scanner provider reviewed | Security / DPO | Not started | Data-processing + data-location suitability for confidential legal docs |
| Storage location reviewed | DPO | Not started | Region, encryption at rest, access controls |
| Processor agreements reviewed | DPO / Legal | Not started | Hosting, DB, Redis, storage, scanner, error tracking |
| DPIA requirements reviewed | DPO | Not started | Assess need given document + sharing processing |
| Privacy notice updated | DPO | Not started | Reflect new processing (versions, shares, scanning) |
| Data-subject rights process reviewed | DPO | Not started | Access/erasure interplay with legal hold |
| Incident response reviewed | Security | Not started | Include leaked-link + infected-file playbooks |
| Backup & recovery tested | Technical | Not started | Rehearsal plan authored; execute on staging |
| Accessibility findings reviewed | Product | Not started | WCAG 2.2 AA principles; no certification claimed |
| Account deletion requirements assessed | DPO / Technical | Not started | Interaction with retention/hold/audit |
| Mobile-store requirements | Product | Deferred | Mobile deferred; see mobile-api-readiness |
| SRA Accounts Rules scope separation | COLP | Not applicable (this release) | No legal-accounting features in scope; clearly separated |

## Engineering release gates
| Gate | Status | Evidence |
|---|---|---|
| Migrations additive & non-destructive | Approved (code) | SQL-safety tests; offline diff |
| Migrations applied & verified on staging | Blocked | needs staging DB |
| Backup + rollback rehearsed | Blocked | plan authored |
| Backfills dry-run reviewed then applied | Blocked | scripts + guard implemented |
| Malware scanning enforced (fail closed) | Approved (code) | unit tests |
| Public-share rate limiting | Approved (code) | unit tests |
| Tenant isolation (app layer) | Approved (unit) + staging pending | Part K |
| RLS defence-in-depth | Deferred (2E-RLS) | assessment |
| Lint clean on transformation surface | Approved | see `lint-baseline-remediation.md` |
| Legacy lint debt remediated | In review | remediation plan |
| Type-check / build / unit / e2e green | Approved | validation section of 2D report |
| Monitoring/alerts configured (staging) | Blocked | plan in security/perf reports |

## Hard production blockers (must be Approved/Done before any production release)
1. Staging migrations applied + verified; backup + rollback rehearsed.
2. Malware scanner provisioned, provider reviewed, live EICAR test passed.
3. Rate limiter backed by Redis (not the in-memory default) in a multi-instance deploy.
4. UAT executed and signed off; zero open Critical/High defects.
5. Retention/destruction/legal-hold/secure-share policies approved by COLP/DPO.
6. Monitoring + alerts live; incident playbooks approved.
7. Legacy lint errors in active production code remediated (or explicitly accepted
   by the technical owner with a tracked plan).
