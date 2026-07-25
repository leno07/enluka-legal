# Risk Register — Enluka Legal Transformation

_Milestone 0. Likelihood (L) / Impact (I): Low / Med / High. Score = L×I qualitative._

## Security risks

| ID | Risk | L | I | Mitigation | Milestone |
|---|---|---|---|---|---|
| S1 | **Cross-firm data leak.** `tenantPrisma` auto-scopes only 3/17 models; the rest rely on manual `firmId` filters. One forgotten filter exposes another firm’s data. | Med | High | Repository pattern requiring `TenantContext`; expand auto-scope to all tenant models; add PostgreSQL RLS as defence-in-depth; integration tests asserting isolation. | M1 |
| S2 | **No RLS.** No database-level tenant guard. | Med | High | RLS policies on all `firm_id` tables; app connects with a role subject to RLS. | M1 (scripts) → gated apply |
| S3 | **Stale JWT authorisation.** Role is embedded in the 15m access token; a demotion/suspension isn’t enforced until expiry. | Med | Med | Shorten access TTL or check a server-side session/version claim; revocation list. | M1–M2 |
| S4 | **Weak/duplicated auth surface.** Token in cookie *and* Authorization header; `JWT_SECRET` default is `change-me`. | Low | High | Verify prod secret; standardise token transport; document threat model. | M1 |
| S5 | **Upload safety.** No malware scan / deep MIME/extension/hash validation; `downloadFromS3` buffers whole files in memory (large-file DoS). | Med | Med | MIME+hash+scan gate before a document becomes available; stream downloads; never expose S3 keys. | M4 |
| S6 | **Audit blind spots.** `auditLog` swallows write failures. | Med | Med | Route audit failures to a durable log/DLQ; alert on audit write errors. | M1 |
| S7 | **`no-explicit-any` (109).** Reduced type safety around auth, tenancy, forms. | High | Low | Gradually replace with typed generics; lint gate on new code. | M1+ ongoing |
| S8 | **AI cross-firm / hallucination.** Court-order extraction has no strict schema validation, no provenance, no human-review gate beyond confirm. | Med | Med | Strict Zod schema on extraction output; per-firm scoping; provenance + review state on AI outputs. | M5/M8 |

## Migration risks

| ID | Risk | L | I | Mitigation | Milestone |
|---|---|---|---|---|---|
| M1r | **Contact backfill is lossy.** Clients are free-text `Matter.clientName`; deriving a `Contact` requires dedup and manual review. | High | Med | Deterministic normalise+dedup with a human review queue; keep `clientName` as source of truth until verified. | Client 360 |
| M2r | **Consent defaults.** Importing consent as anything but `UNKNOWN` risks unlawful marketing (PECR). | Med | High | Default `UNKNOWN`; block loyalty/marketing sends until explicit consent captured. | Loyalty |
| M3r | **Schema-wide relation edits.** Adding `firm` relations to new models forces `Firm` back-relation edits. | Low | Med | Additive, reviewed migration; validate with `prisma validate` + `migrate diff`. | per model |
| M4r | **Two Prisma clients.** Orphaned `src/generated/prisma` vs `@prisma/client`. | Med | Low | Standardise on `@prisma/client`; delete/regenerate the orphan. | M1 |
| M5r | **Prod is Neon.** Migrations run against a live managed DB. | Low | High | Test on docker Postgres first; `migrate deploy` in a gated window; backup before each deploy. | every migration |

## Deployment / operational risks

| ID | Risk | L | I | Mitigation | Milestone |
|---|---|---|---|---|---|
| D1 | **No home for worker + Redis.** Vercel can’t host a long-running BullMQ consumer; MinIO is dev-only. | High | High | Provision worker host (Railway/Fly/Render/container) + managed Redis + real S3/R2 **before** making work async. | Before M5 |
| D2 | **Vercel account mismatch.** Local CLI is `itc-spl`; project org differs → can’t redeploy from this machine. | High | Med | Re-auth to the owning account or set up CI deploy with project tokens. | M1 |
| D3 | **`.env` still localhost.** Prod env values are external/unknown. | Med | Med | Document required env vars; verify Vercel/worker env parity; secrets management. | M1 |
| D4 | **Silent async cutover.** Moving parse-order off the request path changes latency/UX and needs the worker live first. | Med | High | Feature-flag the async path; keep sync fallback until worker proven; monitor. | M5 |

## Product / delivery risks

| ID | Risk | L | I | Mitigation | Milestone |
|---|---|---|---|---|---|
| P1 | **No test net.** Zero tests; refactoring auth/tenancy/workers is unguarded. | High | High | Stand up Vitest + Playwright and cover roles/permissions/tenancy **first**. | M1 |
| P2 | **Bundles stuck GENERATING** (producer commented out, consumer stub). | High | Med | Small fix: wire producer→worker or generate inline behind a flag; add status timeout. | M1 quick win |
| P3 | **Compliance overreach.** Claiming SRA/AML/PECR/GDPR readiness because code exists. | Med | High | Mark all such controls “requires specialist assurance”; DPIA; legal review before live. | throughout |
| P4 | **Scope creep vs live prod.** Transformation is large; production is live and must keep working. | Med | High | Feature flags + additive migrations + compatibility routes; one milestone at a time with validation. | throughout |

## Top 5 to resolve first
1. **P1** stand up tests · 2. **S1/S2** tenant isolation + RLS · 3. **D1** async infra plan ·
4. **M1r/M2r** Contact + consent strategy · 5. **P2** fix stuck bundles (quick win).
