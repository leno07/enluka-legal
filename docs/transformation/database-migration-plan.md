# Database Migration Plan — `schema-additions.prisma` vs current schema

_Milestone 0 deliverable. **Analysis only — nothing is merged.** Produces a model-by-model
recommendation for a future, gated migration._

Source: `docs/transformation-pack/02-core-platform/prisma/schema-additions.prisma`
Target: `prisma/schema.prisma` (17 models, 11 enums, 1 applied migration `20260218194716_init`).

## 0. Inventory delta

**New enums (6):** `ConsentChannel`, `ConsentState`, `CommunicationPurpose`,
`CommunicationStatus`, `WorkflowRunStatus`, `ApprovalStatus`.
**New models (8):** `ClientProfile`, `CommunicationConsent`, `CommunicationTemplate`,
`CommunicationCandidate`, `OutboxEvent`, `ProcessedEvent`, `WorkflowDefinition`, `WorkflowRun`.
**No model in the additions has the same name as an existing model** → no direct name collision.
**No field is added to an existing model** → the additions are purely new tables.

## 1. Global observations (apply to most addition models)

- **Loose foreign keys, no relations.** Every addition model stores `firmId String @map("firm_id")`
  but declares **no `@relation` to `Firm`** and adds no back-relation on `Firm`. The current schema’s
  convention is `firm Firm @relation(fields:[firmId], references:[id])` with a matching `Firm.xxx[]`
  back-relation. **Adaptation required:** add relations + `Firm` back-relations, or consciously keep
  them relation-less (acceptable for `OutboxEvent`/`ProcessedEvent`, not for tenant business data).
- **Not covered by `tenantPrisma`.** New tenant-owned models must be added to the `TENANT_MODELS`
  set in `src/lib/tenant.ts` (or replaced by the planned repository pattern), else they won’t be
  auto-scoped.
- **Generator path mismatch.** Additions’ sibling reference code imports `@/generated/prisma`; the
  app uses `@prisma/client`. Standardise on one before merging (recommend `@prisma/client`).
- **`ApprovalStatus` is orphaned** — declared but no model in the additions uses it. Do not merge it
  until an `Approval` model exists (keeps the schema clean; unused enums are noise).

## 2. Model-by-model recommendation

### 2.1 `ClientProfile` → `client_profiles`
- **Depends on a `Contact` model that does not exist.** `contactId String @unique` implies a
  `Contact`/`Client` table; the app currently only has `Matter.clientName` (free text).
- **Recommendation:** 🟥 **Blocked.** Introduce a `Contact` entity first (Client 360 milestone).
  Then add `ClientProfile` with `contact Contact @relation(...)` and `firm Firm @relation(...)`.
- **Overlap:** none with existing fields.
- **Indexes:** keep `@@index([firmId, dateOfBirth])` (needed for the birthday scan). Add `firmId`
  relation index.
- **Backfill:** derive `Contact` rows from distinct `Matter.clientName` (lossy — names aren’t unique
  keys; needs dedup + manual review). `dateOfBirth` unknown → nullable, backfill later via intake.

### 2.2 `CommunicationConsent` → `communication_consents`
- **Recommendation:** ✅ safe to add **after** Contact exists. Good composite unique
  `@@unique([firmId, contactId, channel, purpose])` and `@@index([firmId, state, channel])`.
- **Naming/enum overlap:** uses `ConsentChannel {EMAIL SMS PHONE POST PORTAL}` which **overlaps**
  the existing `NotificationChannel {IN_APP EMAIL SMS PUSH}`. Two channel enums will coexist and
  can confuse. **Adaptation:** document that `ConsentChannel` governs consent/marketing and
  `NotificationChannel` governs in-app delivery; do **not** unify hastily (they have different value
  sets and semantics).
- **Backfill:** **no existing consent data.** Default every row to `state = UNKNOWN` — never assume
  `GRANTED` (PECR). Loyalty/marketing sends stay blocked until explicit consent captured.

### 2.3 `CommunicationTemplate` → `communication_templates`
- **Recommendation:** ✅ safe additive. No overlap (app has no template concept).
- **Unique:** `@@unique([firmId, key, locale, version])` good.
- **Backfill:** seed default templates (birthday, service update) with `active=false` until reviewed.

### 2.4 `CommunicationCandidate` → `communication_candidates`
- **Recommendation:** ✅ safe additive; central to the birthday/loyalty flow.
- **Unique/index:** `@@unique([firmId, dedupeKey])` (dedupe `firm:client:birthday:year`) +
  `@@index([firmId, status, scheduledFor])` — both required, keep.
- **Adaptation:** `templateId`/`contactId` should become relations once `Contact` and template
  exist. Add FK to `CommunicationTemplate`.
- **Backfill:** none (operational table).

### 2.5 `OutboxEvent` → `outbox_events`
- **Recommendation:** ✅ **safe to add early** (Milestone 1). No dependencies. `firmId` nullable is
  intentional (system events).
- **Index:** `@@index([publishedAt, occurredAt])` supports the dispatcher’s “unpublished, oldest
  first” scan. **Add** `@@index([firmId])` if per-tenant querying is needed.
- **Backfill:** none.

### 2.6 `ProcessedEvent` → `processed_events`
- **Recommendation:** ✅ safe to add early. Composite PK `@@id([consumer, eventId])` gives exactly
  the idempotency guarantee `idempotency.ts` needs. No backfill.

### 2.7 `WorkflowDefinition` → `workflow_definitions`
- **Recommendation:** ✅ safe additive; defer until Workflow milestone. `@@unique([firmId, key, version])` good.

### 2.8 `WorkflowRun` → `workflow_runs`
- **Recommendation:** ✅ safe additive; defer to Workflow milestone. Add relation to
  `WorkflowDefinition`; add `firm` relation. `@@index([firmId, aggregateType, aggregateId])` good.

## 3. Recommended phased migration order

| Phase | Models | Risk | Rationale |
|---|---|---|---|
| M1 (foundations) | `OutboxEvent`, `ProcessedEvent` | 🟢 low | No deps, no backfill; unblocks event-driven + idempotency. |
| Client 360 | `Contact` (**new, author it**), `ClientProfile` | 🟠 med | Requires clientName backfill + dedup. |
| Loyalty | `CommunicationConsent`, `CommunicationTemplate`, `CommunicationCandidate` | 🟠 med | Consent defaults `UNKNOWN`; seed templates inactive. |
| Workflow | `WorkflowDefinition`, `WorkflowRun`, (+`ApprovalStatus` when `Approval` lands) | 🟡 | Defer until engine designed. |

## 4. Migration mechanics & guardrails

- **Additive only.** Every step is `CREATE TABLE`/`CREATE TYPE`; no `DROP`/`ALTER` on existing
  tables. Never drop a production table without an explicit, approved plan (MASTER_PROMPT #3).
- Generate migrations with `prisma migrate dev` locally against the docker Postgres, review the SQL,
  then `prisma migrate deploy` to Neon in a gated step.
- Add `firmId`-leading composite indexes on all new tenant tables (architecture doc requirement).
- Plan RLS policies for the new tenant tables in the same milestone (see risk register).
- Backfill scripts live in `scripts/` (pattern already used: `migrate-key-dates.mjs`,
  `seed-neon.mjs`), are idempotent, and log what they touch.
- Reconcile the orphaned `src/generated/prisma/` before adding models (avoid two client copies).

## 5. Do-not-merge-yet summary

`ClientProfile`, `CommunicationConsent`, `CommunicationCandidate` are **blocked** on a `Contact`
model. `ApprovalStatus` is **blocked** on an `Approval` model. `WorkflowDefinition`/`WorkflowRun`
should wait for the workflow engine design. Only `OutboxEvent` + `ProcessedEvent` are recommended
for the earliest (Milestone 1) additive migration.
