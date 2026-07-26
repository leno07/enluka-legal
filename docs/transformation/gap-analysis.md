# Gap Analysis — Current App vs Transformation Blueprint

_Milestone 0. Maps the 13 target modules (blueprint `01-product-blueprint/MODULES.md`) and the
MASTER_PROMPT milestones against what exists today._

Legend: ✅ exists · 🟡 partial · 🟥 scaffold-only / non-functional · ⬜ not started

## 1. Module-by-module

| # | Target module | Status | Notes / gap |
|---|---|---|---|
| 1 | Firm, Identity & Access | 🟡 | Firm + users + 8-role RBAC + JWT exist. Missing: MFA, SSO, teams, delegated admin, matter walls, field restrictions, access reviews, session controls. |
| 2 | Client & Relationship Mgmt | 🟥 | **No `Contact`/`Client` entity** — clients are only a `Matter.clientName` string. No relationship graph, consent, vulnerability flags, timeline, duplicate resolution. Blueprint `schema-additions.prisma` (`ClientProfile`, `CommunicationConsent`) **depends on a Contact model that does not exist**. |
| 3 | Intake, Conflict & Onboarding | ⬜ | Nothing. No enquiry, conflict search, estimate, engagement, AML/KYC, conversion. |
| 4 | Matter Command Centre | 🟡 | Matter profile, role-holders, directions, documents, bundles, key dates exist. Missing: party graph, chronology, matter plan, risks, undertakings, approvals, closure checklist, “Matter Pulse” rail, activity stream. |
| 5 | Document & Email Mgmt | 🟡 | Upload/download/categories/share exist. Missing: versioning, email capture, OCR, comparison, templates/merge, retention, legal hold, bulk export, malware scan. |
| 6 | Workflow & Approvals | 🟥 | No workflow engine. `WorkflowDefinition`/`WorkflowRun` only in blueprint additions (not merged). |
| 7 | Deadline Intelligence | 🟡 | AI extraction + confirm + key dates + escalation **schema** exist, but extraction is synchronous, and `check-deadlines` (reminders/escalation) and the scheduler do **not** run. No deterministic date-calc engine (blueprint ships a `deadline-engine.ts` reference, not wired). |
| 8 | Time & Billing | ⬜ | Nothing. |
| 9 | Legal Accounting | ⬜ | Nothing. Requires separately-assured double-entry subsystem. |
| 10 | Client Portal | 🟡 | Only public bundle share links exist. No authenticated least-privilege portal. |
| 11 | Relationship / Loyalty Studio | 🟥 | Birthday/anniversary/consent engine only in blueprint (additions + `birthday` route + workers reference). Not merged, and depends on Contact + consent + SMS provider + scheduler. |
| 12 | Reporting & Insights | 🟡 | Dashboard with metric cards exists; no reporting warehouse, exports, or operational dashboards. |
| 13 | Private Matter AI | 🟡 | One AI use (court-order extraction). No permission-filtered retrieval, citations, prompt/version audit, or human-review gating. |

## 2. Cross-cutting platform controls (MASTER_PROMPT §Milestone 1)

| Control | Status | Gap |
|---|---|---|
| Tenant repository pattern / `TenantContext` | 🟡 | `tenantPrisma` extension covers 3/17 models; blueprint ships a `tenant-context.ts` reference (not wired). Need full coverage + repo pattern. |
| PostgreSQL RLS | ⬜ | None. Defence-in-depth missing. |
| Transactional outbox | 🟥 | `OutboxEvent`/`ProcessedEvent` in blueprint additions only; no dispatcher. |
| Idempotent consumers | 🟥 | `idempotency.ts` reference only; workers are stubs. |
| Feature-flag service | ⬜ | None. Required to run old/new in parallel. |
| Job monitoring / dead-letter | ⬜ | Workers exist but no monitoring, DLQ, backoff config, or dashboards. |
| Structured audit (old/new + metadata) | ✅ | Exists; needs hardening (don’t swallow failures). |
| Observability (logs/traces/metrics) | ⬜ | Console logging only. |

## 3. Async pipeline gap (MASTER_PROMPT constraint #5)

Heavy work must not run in request handlers. Today:

| Job | Producer | Consumer | Scheduler | Verdict |
|---|---|---|---|---|
| parse-order | ❌ runs **synchronously** in API route | 🟥 stub | — | Violates constraint #5 |
| generate-bundle | ❌ commented out | 🟥 stub | — | Bundles stuck `GENERATING` |
| send-notification | ❌ none | 🟥 stub | — | No delivery |
| check-deadlines | ❌ none | 🟥 stub | ❌ none | Reminders/escalation never fire |

## 4. Testing & quality gap

- No test runner, no tests (empty `__tests__` tree). MASTER_PROMPT requires unit + integration +
  Playwright coverage and a coverage report. **This is the single biggest safety gap** before any
  refactor.
- 110 lint errors (mostly `no-explicit-any`) — TS strict mode is on but `any` is widespread.

## 5. Compliance gap (blueprint `05-ip-and-compliance`)

Not started and explicitly flagged as requiring specialist assurance: UK GDPR lawful basis &
retention, PECR consent/opt-out for SMS, SRA Accounts Rules, AML/KYC, WCAG 2.2 AA, DPIA, AI
governance/provenance, legal hold/defensible deletion. **Code existing ≠ compliance** (MASTER_PROMPT #7).

## 6. Biggest blockers (must be resolved before dependent modules)

1. **No `Contact` entity** → blocks Client 360, consent, relationship studio, birthday SMS, and
   the entire `schema-additions.prisma`.
2. **No async infra home** (worker host + managed Redis + real S3) → blocks Milestone 5+ in prod.
3. **No test harness** → blocks safe refactoring of auth/tenancy/workers.
4. **Partial tenant scoping + no RLS** → security blocker for multi-firm scale.
