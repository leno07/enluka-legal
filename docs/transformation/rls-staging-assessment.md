# PostgreSQL RLS — Staging Assessment (Milestone 2D, Part L)

> **Decision: DEFER RLS to a dedicated milestone (2E-RLS).** The architecture calls
> for RLS as defence in depth, but the current Prisma connection model uses a single
> shared application role with **no per-request session tenant context**, and
> tenant scoping for several tables is **indirect** (through `matter.firm_id`).
> Introducing partial RLS now would risk breaking cross-cutting/worker queries while
> giving a false sense of complete tenant protection. Tenant isolation today is
> enforced in the application layer (TenantContext + firm-scoped repositories/queries),
> which is tested and effective; RLS should be added as a **complete, separately
> tested** layer, not a partial one.

## Why not now
- **Connection model**: `src/lib/prisma.ts` uses one pooled `pg` connection with one
  DB role. RLS needs a trusted per-transaction `SET LOCAL app.firm_id = …` (or a
  `SET ROLE`) derived from the verified `TenantContext`. That plumbing does not yet
  exist and must be added and tested first (including pooling implications).
- **Indirect tenancy**: tables like `directions`, `calendar_events`, `key_dates`,
  `bundle_documents` have no `firm_id` column; their policies must join through the
  parent. This must be complete and tested for *every* table before claiming RLS.
- **Background jobs**: the worker/outbox dispatcher runs cross-firm and would need a
  controlled BYPASSRLS role — untested today.

## Per-table policy plan (to implement in 2E-RLS)
| Table | Tenant path | Proposed policy (USING) | Notes |
|---|---|---|---|
| `matters` | direct `firm_id` | `firm_id = current_setting('app.firm_id')::text` | Anchor |
| `contacts` | direct `firm_id` | same | |
| `documents` | via `matter_id` | `EXISTS(SELECT 1 FROM matters m WHERE m.id=matter_id AND m.firm_id=…)` | Indirect |
| `document_versions` | direct `firm_id` (+doc) | `firm_id = …` | 2C2B — has firm_id |
| `document_retention` | direct `firm_id` | `firm_id = …` | 2C2B |
| `document_shares` | direct `firm_id` | `firm_id = …` (app path); public route uses a system role | 2C2B |
| `bundles` | via `matter_id` | join matters | |
| `bundle_documents` | via `bundle→matter` | nested join | |
| `directions` | via `matter_id` | join matters | |
| `calendar_events` | via `matter_id` | join matters | |
| `key_dates` | via `matter_id` | join matters | |
| `matter_assignments` | via `matter_id` | join matters | |
| `notifications` | via `user_id`→`firm` | join users | User-scoped |
| `acknowledgements` | via `user_id` | join users | |
| `audit_logs` | direct `firm_id` | `firm_id = …` (+ system writes) | |
| `escalation_policies` | direct `firm_id` | `firm_id = …` | |
| `outbox_events` | nullable `firm_id` | BYPASSRLS system role | Global events |
| `processed_events` | none (system) | system role only | |
| `users`, `firms` | identity | careful policies; auth path needs pre-context reads | Bootstrap concern |

## Roles
- **`app_staging`** (runtime): RLS-enforced; receives `SET LOCAL app.firm_id` from a
  trusted middleware derived from the verified JWT — never from request data.
- **`worker_staging`**: `BYPASSRLS` for controlled cross-firm jobs (outbox dispatch,
  scheduled scans), with its own audited query paths.
- **`migrate_staging`**: DDL only; not used at runtime.

## Migration impact / Prisma compatibility
- RLS policies are added by a **separate reviewed migration**; Prisma queries are
  unchanged but must run inside a transaction that first sets the tenant GUC. This
  needs a Prisma `$transaction` wrapper or a middleware that issues `SET LOCAL`.
- Connection pooling (pgbouncer/Neon) must use **session or transaction** pooling
  compatible with `SET LOCAL` — a known gotcha to validate.

## Test strategy (required before enabling)
- Direct-tenant tables: a Firm A session cannot select/mutate Firm B rows.
- Indirect tables: same, via the parent join, for every listed table.
- Worker BYPASSRLS: cross-firm jobs still function.
- Public share route: resolves via a system path without leaking other firms' data.
- Negative tests: missing GUC → **deny all** (fail closed), not allow all.

## Known exceptions
Auth/bootstrap reads (`users`, `firms`) occur before a tenant context exists; these
need carefully scoped policies or a narrow pre-context role. The public share route
intentionally reads one share by token hash and must use a constrained system path.

**Conclusion:** RLS is specified here and deferred to milestone 2E-RLS with the
plumbing, roles and tests above. This milestone does **not** claim RLS-based tenant
protection; application-layer isolation remains the enforced control and is tested
in Part K.
