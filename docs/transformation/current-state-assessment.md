# Current-State Assessment — Enluka LexSuite

_Milestone 0 audit. Branch: `feature/enluka-legal-transformation`. Date: 2026-07-25._

This document records what the `enluka-lexsuite` repository **actually** contains today,
verified by inspecting source, schema, migrations, workers and by running the toolchain.
It is descriptive, not aspirational. No production functionality was changed to produce it
(the only code change in Milestone 0 is a build-hygiene `tsconfig` exclude — see §10).

---

## 1. Stack (verified from `package.json` + lockfile)

| Layer | Technology | Version |
|---|---|---|
| Framework | Next.js (App Router) | 16.1.6 |
| UI runtime | React / React DOM | 19.2.3 |
| Language | TypeScript (strict) | ^5 |
| ORM | Prisma (`prisma-client-js`) + `@prisma/adapter-pg` + `pg` Pool | 7.4.0 |
| DB (prod) | PostgreSQL via Neon (`@neondatabase/serverless`) | — |
| Queue | BullMQ + ioredis | 5.69 / 5.9 |
| Object store | AWS SDK v3 S3 + presigner (MinIO in dev) | 3.99x |
| AI | `@anthropic-ai/sdk` | ^0.76 |
| Auth | `jsonwebtoken` + `bcryptjs` | 9 / 3 |
| Email | `nodemailer` | ^8 (installed, **unused**) |
| PDF | `pdf-lib` | ^1.17 (installed, **unused**) |
| Styling | Tailwind v4 (`@theme`), shadcn/ui, Radix | 4 |
| Data/forms | @tanstack/react-query, react-hook-form, Zod v4, sonner | — |

Runtime processes: **`web`** (Next.js UI + API/BFF) and **`worker`** (`tsx` BullMQ consumer).
No `scheduler` process exists.

---

## 2. What already EXISTS and is functional

- **Authentication** — register / login / logout / refresh / me. Passwords `bcrypt` (12 rounds).
  JWT access (15m) + refresh (7d). Refresh tokens persisted in `refresh_tokens` (revocable).
  Access token stored in cookie `lexsuite_access_token` **and** sent as `Authorization: Bearer`.
- **Route protection** — `src/middleware.ts` (Next 16 compiles it as “Proxy”; confirmed present
  in build output as `ƒ Proxy (Middleware)`). Cookie-based guard over `/dashboard`, `/matters`,
  `/calendar`, `/notifications`, `/admin`.
- **RBAC** — 8-tier `ROLE_HIERARCHY` (`PARALEGAL`→`ADMIN`) in `src/lib/roles.ts`; resource×action
  `PERMISSION_MATRIX` in `src/lib/permissions.ts`; enforced per-route via `requireAuth` /
  `requireRole` / `hasMinRole`.
- **Audit logging** — `src/lib/audit.ts` writes `action`, `entityType`, `entityId`, old/new JSON,
  IP and user-agent. Used across mutating routes.
- **Matters** — CRUD, 4 role-holders (owner / matter manager / matter partner / client partner),
  assignments, status.
- **Directions** — court-order parsing to structured directions **(runs synchronously — see §4)**,
  human confirm workflow, confidence scores.
- **Documents** — upload to S3 (presigned), categories, download.
- **Bundles** — assembly UI + ordered/sectioned documents + share links **(generation does not run — see §4)**.
- **Share links** — public tokenised bundle access (expiry, access cap, optional password).
- **Calendar / Key Dates / Notifications** — schema, UI and CRUD; `.ics` export exists.
- **Admin** — firm settings, members, escalation policies, audit-log viewer.
- **Deployment** — live at `https://enluka-lexsuite.vercel.app` (returns 200 → `/login`).

## 3. What is PARTIALLY implemented

| Area | Present | Missing |
|---|---|---|
| **Bundle generation** | UI, route, `Bundle`/`BundleDocument` schema, `pdf-lib` dep | Actual PDF assembly. Route sets `status=GENERATING` then returns; queue call is commented out → **bundles stick in GENERATING permanently** (functional bug). |
| **Notifications delivery** | `Notification` schema, in-app UI, acknowledge flow, `nodemailer` dep | No sender. `send-notification` worker is a stub; no email/SMS/push ever dispatched. |
| **Deadlines / escalation** | `KeyDate`, `CalendarEvent`, `EscalationPolicy`, `EscalationEvent` schema; `ESCALATION_OFFSET_HOURS` constants | No `check-deadlines` logic, **no scheduler** → reminders and escalations never fire. |
| **Tenant auto-scoping** | `tenantPrisma` Prisma `$extends` | Covers only **3 of 17** models (`Matter`, `EscalationPolicy`, `AuditLog`). Everything else relies on manual `firmId` filters. |

## 4. What is SCAFFOLDED but NON-FUNCTIONAL

- **All four BullMQ workers** (`worker/processors/*.ts`) are 6-line stubs: a `console.log` and a
  `// Implementation in Phase N` comment. Workers are registered with concurrency
  (parse-order 2, notifications 5, bundle 1, deadline 1) but do no work. _(Full detail in
  `../transformation/…` worker gap section and the report.)_
- **No producer enqueues any job.** `getBundleQueue().add(...)` is commented out;
  `parse-order` runs inline in the request handler; `notifications`/`deadline-check` have no
  producers and no scheduler.
- **Test scaffolding** — `__tests__/{unit/lib,unit/validators,integration/api,integration/workers,e2e}`
  directories exist but contain **zero test files**. No runner (no jest/vitest/playwright), no
  `test` script.
- **`src/generated/prisma/`** — an orphaned generated client (gitignored). The app imports from
  `@prisma/client`; only the transformation-pack reference code targets `@/generated/prisma`.

## 5. Toolchain baseline (measured this session)

| Check | Command | Result |
|---|---|---|
| Dependencies | `node_modules` present (622 pkgs) | OK, no install needed |
| Prisma schema | `npx prisma validate` | ✅ **valid** |
| Type-check (app) | `npx tsc --noEmit` (excl. `docs/`) | ✅ **0 errors** |
| Lint | `npx eslint .` | ❌ **110 errors + 33 warnings** — all pre-existing in `src/` (109 `no-explicit-any`, 29 `no-unused-vars`, 5 react-hooks). Next 16 does **not** fail the build on lint. |
| Tests | — | ⚠️ **none exist** |
| Production build | `npm run build` | ✅ **passes** (after `tsconfig` docs exclude — §10) |

## 6. Security & tenancy posture (summary — risks tracked in `risk-register.md`)

- Tenant isolation is **mostly manual**; the auto-scoping extension covers 3/17 models. No
  PostgreSQL RLS. A single forgotten `firmId` filter = cross-firm leak.
- Role is trusted from the JWT payload; role changes need re-login (no mid-session revocation of
  the 15m access token).
- `JWT_SECRET` default in `.env.example` is `change-me-…`; prod secret must be verified.
- `auditLog` **swallows failures** (`catch → console.error`) — audit gaps are invisible.
- Uploads have **no malware scan / deep MIME validation**; `downloadFromS3` buffers whole files
  into memory.
- **No idempotency keys** on write APIs or workers.

## 7. Deployment reality

- Prod: Vercel project `enluka-lexsuite`, org `team_LYoR4HQjLw82sbsaqJjVAtOT`, live URL above.
- Local Vercel CLI is authenticated to a **different** account (`itc-spl`) → cannot redeploy this
  project from this machine without re-auth.
- `.env` still points at **localhost** Postgres/Redis/MinIO; production values are external.
- **Worker + Redis have no home on Vercel** (serverless can’t host a long-running BullMQ consumer).
  Moving heavy work async (Milestone 5) requires a worker host + managed Redis + real S3/R2.

## 8. Must PRESERVE

- `20260218194716_init` migration and existing data shape; existing Matter/Direction/Document/
  Bundle URLs; auth cookie name `lexsuite_access_token`; seed users and demo seed data; the live
  production deployment.

## 9. Must REPLACE / UPGRADE

- Synchronous `parse-order` → async worker (MASTER_PROMPT constraint #5).
- Hardcoded AI model `claude-sonnet-4-20250514` → env-configured, current model.
- Partial tenant extension → full coverage + RLS defence-in-depth.
- Bundle “stuck GENERATING” wiring.
- Gradual removal of `no-explicit-any` debt (109 occurrences).

## 10. Only change made during Milestone 0

`tsconfig.json` `exclude`: `["node_modules"]` → `["node_modules", "docs"]`.
Reason: extracting the transformation-pack placed reference `.ts` files under `docs/`; the
`**/*.ts` include made `next build` type-check them and fail. Excluding `docs/` restores the
green build baseline. **No application code, schema, or reference file was modified.** Committed
separately as `build: exclude docs/ from TypeScript compilation`.
