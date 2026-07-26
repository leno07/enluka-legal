# Implementation Roadmap — Safest Milestone Order

_Milestone 0. Reconciles the MASTER_PROMPT sequence and the blueprint roadmap with what the audit
found, ordered by **safety and dependency** rather than by feature appeal._

## Principles (from MASTER_PROMPT)
- Additive migrations + explicit backfills; never drop production tables without an approved plan.
- Every write: tenant-scoped, authorised, Zod-validated, audited, idempotent on retry.
- Feature-flag old vs new so both run in parallel during migration.
- No “implement later” placeholders in production paths.
- Don’t claim legal/SRA/AML/accounting compliance because code exists.

## Milestone map

### ✅ M0 — Repository audit & safety baseline (this milestone)
Audit docs, branch, baseline checks, green build restored, schema diff, worker gap. **Done.**

### M1 — Platform foundations _(recommended next; additive, low-risk)_
Unblocks everything else and creates the safety net the repo lacks.
1. **Test harness** — Vitest (unit) + Playwright (smoke). First tests: `roles`/`permissions`,
   auth token round-trip, tenant isolation. _Highest priority — nothing is safe to refactor without it._
2. **Feature-flag service** — env defaults + optional DB `FeatureFlag` table, server-side eval,
   default OFF. (See `feature-flag-plan.md`.)
3. **Full tenant scoping** — `TenantContext` repository pattern; expand auto-scope to all tenant
   models; author RLS migration **scripts** (apply in a gated step, not blind).
4. **Transactional outbox** — additive migration for `OutboxEvent` + `ProcessedEvent`; a dispatcher;
   wire `idempotency.ts` (`runOnce`) into a first consumer.
5. **Audit hardening** — stop swallowing failures; route to durable log; alert.
6. **Job monitoring** — BullMQ dashboard, bounded attempts + exponential backoff + DLQ visibility.
7. **Quick win** — fix **P2 stuck bundles** (wire producer→worker behind a flag, or generate inline
   with a status timeout) as the first real vertical slice proving the async pattern.

_Migrations in M1: `outbox_events`, `processed_events` only. No existing table altered._

### M2 — Application shell & design system
Design tokens (`03-ui-ux/styles/tokens.css`), responsive shell, role-based “Today”/work-queue,
landing + sign-in from the UI pack, WCAG 2.2 AA on core journeys. Behind the new-shell flag; old
dashboard stays until parity. **No schema changes.**

### M3 — Client 360 & intake _(unblocks the loyalty schema)_
Author the **`Contact` entity** (the missing dependency), then `ClientProfile`, relationship graph,
consent centre, timeline, duplicate detection. Backfill `Contact` from `Matter.clientName` with a
review queue. Enquiry → conflict → estimate → onboarding → matter conversion. Permission + audit tests.

### M4 — Matter command centre
Configurable matter canvas + “Matter Pulse” rail; parties, chronology, tasks, key dates, risks,
undertakings, activity stream, financial/sentiment summaries. **Preserve existing matter URLs**
via redirects/compatibility routes.

### M5 — Asynchronous court-order pipeline _(requires async infra — see D1)_
Implement all four workers properly (parse-order, check-deadlines, generate-bundle,
send-notification) with strict schemas, idempotency, backoff, DLQ, provenance and reviewer
notification. Move parse-order off the request path behind a flag with sync fallback. Add the
`scheduler` process (deadline scans, stale-matter, birthday dispatch).

### M6 — Relationship Studio & birthday SMS _(requires Contact + consent + SMS provider + scheduler)_
Merge the loyalty schema; consent centre (purpose×channel); nightly birthday candidate scheduler
using client-local dates; suppression rules; approval, quiet hours, dedupe, provider webhooks,
delivery status, timeline. SMS copy configurable and non-sensitive.

### M7 — Documents, portal, time & money
Versioned repository, email capture, secure sharing; authenticated least-privilege client portal;
time capture → WIP → pre-bills → invoices. **Legal accounting** designed as a separately-assured
double-entry subsystem (immutable postings, controlled reversals).

### M8 — AI & insights
Permission-filtered retrieval with citations, prompt/version audit, no cross-firm data, mandatory
human review for generated legal work; operational dashboards + exportable reports.

## Dependency graph (why this order)
```
M0 ─▶ M1 (tests, flags, tenancy, outbox) ─┬─▶ M2 (shell)
                                          ├─▶ M3 (Contact) ─▶ M6 (loyalty/SMS)
                                          ├─▶ M4 (matter centre)
                                          └─▶ M5 (async workers, needs infra) ─▶ M6, M7
                                                                     M7 ─▶ M8
```
- Contact (M3) is a hard prerequisite for the loyalty schema (M6) and consent.
- Async infra (worker host + Redis + real S3) is a hard prerequisite for M5+ in production.
- Tests + flags + tenancy (M1) are prerequisites for safely touching anything else.

## Definition of done per milestone
Working UI + API + domain rules + migration + seed + permission tests + audit tests + error states
+ accessibility checks + observability + docs; migration note and screenshots in the PR; validation
run after the milestone.
