# Private Matter AI — Activation Runbook

How to safely turn on the Private Matter AI capability that milestones 3A–3G
built. Nothing here has been done yet; every step is a deliberate, gated action.
Do the whole sequence on a NON-production environment first and capture evidence
before touching production.

## Preconditions

- Branch `ai/milestone-3g` (cumulative; contains 3A–3G) is reviewed and merged to
  the release branch.
- The red-team suite is green (`__tests__/unit/lib/ai/red-team.test.ts`).
- Security and privacy sign-off recorded; standard versions (NIST AI RMF, OWASP,
  ICO, SRA) re-verified and dated.

## Migrations (additive; apply in order)

All three are CREATE-only (new tables/enums; no changes to existing tables):

1. `20260728100000_add_private_matter_ai`
2. `20260728110000_add_ai_document_chunks`
3. `20260728120000_add_matter_notes`

- Demo/clean-history DB: `prisma migrate deploy`.
- Prod/divergent-history DB: generate the delta with
  `prisma migrate diff --from-... --to-schema` and apply the reviewed SQL directly
  (the established prod pattern). Confirm the diff is only these new tables.

## Environment variables (per environment)

- `CRON_SECRET` — required for the retention (and birthday) crons; the retention
  cron refuses to run unprotected in production.
- Provider mode (default is the safe FAKE): to use a real model, set BOTH
  `AI_PROVIDER_MODE=live` AND `ANTHROPIC_API_KEY`. Leave unset for safe preview.

## Feature flags (default OFF; enable outermost-first, gradually)

Parent must be on before any child has effect (parent gating is enforced):

1. `FEATURE_PRIVATE_MATTER_AI=true` (parent)
2. Then, as desired: `FEATURE_AI_LAUNCHPAD`, `FEATURE_AI_MATTER_COPILOT`,
   `FEATURE_AI_DOCUMENT_INTELLIGENCE`, `FEATURE_AI_ACTIONS`.
   (`ai_intake`, `ai_billing`, `ai_firm_intelligence` remain registered only.)

Recommended first activation: parent + `ai_launchpad` only, provider FAKE, to
verify governance and UI end-to-end without any model spend.

## Smoke test (post-activation, per environment)

1. `/ai` (Launchpad) loads; provider mode shows fake or live as configured.
2. `/ai/governance` shows flags, approved models, prompts, usage, retention.
3. Generate a matter summary; confirm it is source-linked and REVIEW_REQUIRED.
4. `/ai/reviews` — approve it; "Save as matter note" writes an AI_DERIVED note.
5. If Copilot enabled: index a document (`POST /api/ai/index`), ask a question,
   confirm the answer is source-linked with an evidence flag.
6. Trigger `/api/cron/ai-retention` with the CRON_SECRET header; confirm it runs.

## Kill switch and rollback

- Emergency stop: set `AI_KILL_SWITCH=1` — refuses all AI execution regardless of
  flags. No redeploy of code required (env change + the next request honours it).
- Rollback: set the AI flags back to OFF. The additive migrations are safe to
  leave in place (new tables only); no data loss to existing features.

## Go/no-go for production

Proceed only with: green red-team on the live provider in a controlled
environment, security + privacy sign-off, a rehearsed rollback, and CRON_SECRET
set. Enable the parent flag first, watch the Governance Centre for incidents, then
enable child capabilities incrementally.
