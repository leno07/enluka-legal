# Feature-Flag Plan

_Milestone 0 deliverable. Enables old and new experiences to run in parallel during migration
(MASTER_PROMPT constraint #6). Design only — not implemented in M0._

## Goals
- Ship every transformation slice **dark** and enable it per environment or per firm.
- Keep the current live app fully working while new code lands.
- Make risky cutovers (async parse-order, new shell) reversible with a single flag.

## Storage model (two tiers)
1. **Environment defaults** — `FEATURE_<KEY>=on|off` env vars. Simple, no DB, good for global
   rollout and local dev. Default **OFF** for every new capability.
2. **Per-firm overrides (optional, later)** — a `FeatureFlag` table for tenant-scoped rollout:
   ```prisma
   model FeatureFlag {
     id        String   @id @default(cuid())
     firmId    String?  @map("firm_id")   // null = global default
     key       String
     enabled   Boolean  @default(false)
     rolloutAt DateTime? @map("rollout_at")
     createdAt DateTime @default(now()) @map("created_at")
     @@unique([firmId, key])
     @@index([key])
     @@map("feature_flags")
   }
   ```
   Additive migration; introduce only when per-firm rollout is actually needed.

## Evaluation
- **Server-side only.** A helper `isEnabled(key, ctx?)` resolves: per-firm override → env default →
  hard-coded default (OFF). Never trust a client-sent flag.
- Precedence: explicit firm row > env var > code default.
- Cache per request; avoid a DB hit per check when only env defaults exist.
- Expose a minimal read to the client for UI gating via the authenticated `/api/auth/me` payload
  (never a raw flag-write endpoint).

## Initial flag set

| Key | Guards | Default | Cutover risk |
|---|---|---|---|
| `new_shell` | M2 app shell / “Today” / work queue | OFF | Low (UI only) |
| `client_360` | M3 Contact + Client 360 + consent centre | OFF | Med (new schema) |
| `async_parse_order` | M5 route parse-order to worker vs sync | OFF | **High** — needs worker live; keep sync fallback |
| `async_bundle` | M1/M5 bundle generation via queue | OFF | Med — fixes stuck-GENERATING |
| `deadline_scheduler` | M5 check-deadlines scheduler + escalation | OFF | Med — sends reminders |
| `relationship_studio` | M6 birthday/loyalty engine | OFF | **High** — PECR/consent |
| `ai_retrieval` | M8 permission-filtered RAG | OFF | High — data governance |
| `rls_enforced` | M1 turn on Postgres RLS enforcement | OFF | **High** — mis-scoped policy can break reads |

## Rollout pattern per slice
1. Merge code behind the flag, default OFF → production unaffected.
2. Enable in a preview/staging env; run validation + tests.
3. Enable for one internal/pilot firm (per-firm override).
4. Monitor (errors, latency, audit, job health).
5. Global env default → ON.
6. After a bake period, remove the flag and the old path (avoid permanent forks).

## Guardrails
- Every flag has an **owner, a default (OFF), and a removal criterion** — no permanent dead flags.
- High-risk cutovers (`async_parse_order`, `relationship_studio`, `rls_enforced`) require a
  documented rollback and stay dual-path until proven.
- Flags are **not** a substitute for tenant authorisation — never gate security on a feature flag.
