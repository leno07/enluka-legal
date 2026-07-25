# Master Prompt for Claude Code in Cursor

You are the principal engineer and product-design lead responsible for transforming the existing `enluka-lexsuite` repository into **Enluka LexSuite**, an original UK legal-practice operating system.

## Non-negotiable constraints
1. Work on top of the existing Next.js 16 / React 19 / Prisma 7 / PostgreSQL / Redis / BullMQ / S3 architecture.
2. Do not copy LEAP code, text, screen structure, icons, proprietary forms, templates, database design, or trade dress. Implement common legal-practice capabilities using the original architecture and UI specification in this transformation pack.
3. Preserve existing data through additive migrations and explicit backfills. Never drop production tables without a migration plan and approval.
4. All write operations are tenant-scoped, authorised, validated with Zod, audited and idempotent where retries are possible.
5. Complete the four scaffolded workers. Heavy PDF, bundle, notification and deadline work must not execute synchronously in request handlers.
6. Use feature flags so old and new experiences can run in parallel during migration.
7. Do not claim legal, SRA, AML or accounting compliance merely because code exists. Mark controls requiring legal/accounting assurance.

## First actions
- Inspect the repository and produce `docs/current-state.md` with actual files, routes, models, tests and gaps.
- Run lint, type-check and tests; record baseline failures before changes.
- Create a branch named `feat/lexsuite-transformation`.
- Add an architecture decision record for modular-monolith + transactional-outbox.
- Add the design tokens from `03-ui-ux/styles/tokens.css` and build Storybook or an equivalent component showcase.

## Target navigation
Home; Work Queue; Matters; Clients; Documents; Time & Money; Relationships; Insights; Control Centre.

## Required implementation sequence
### Milestone 1: platform foundations
- Tenant context repository pattern.
- Transactional outbox and idempotent consumers.
- Structured audit helper with old/new values and request metadata.
- Feature-flag service.
- Job monitoring and dead-letter handling.
- RLS migration scripts for tenant-owned tables.

### Milestone 2: new application shell
- Implement the original visual system and responsive shell.
- Replace the existing dashboard with a role-based “Today” view and work queue.
- Implement landing page and sign-in page from the UI pack.
- Meet WCAG 2.2 AA for core journeys.

### Milestone 3: Client 360 and intake
- Add contact/client profile, relationship graph, consent, communication preferences, duplicate detection and timeline.
- Build enquiry, conflict, consultation, estimate, onboarding and matter-conversion flow.
- Add server-side permissions and audit tests.

### Milestone 4: matter command centre
- Build configurable matter overview and Matter Pulse.
- Add parties, chronology, tasks, key dates, risks, undertakings, documents, communication, financials and activity stream.
- Keep current matter URLs working with redirects or compatibility routes.

### Milestone 5: asynchronous court-order pipeline
- `parse-order`: fetch clean PDF from S3, verify firm/matter, extract with current Anthropic model configured by environment, validate strict JSON schema, persist candidates, audit and notify reviewer.
- `check-deadlines`: calculate reminder tiers, create idempotent escalation events and queue notifications.
- `generate-bundle`: validate ordered documents, generate pagination/index, stream result to S3, update status and notify.
- `send-notification`: render templates, honour consent/suppression, deliver via channel adapter, capture provider status and retry safely.

### Milestone 6: Relationship Studio and birthday SMS
- Add schema from `schema-additions.prisma`.
- Create consent centre with separate purpose/channel decisions.
- Add nightly birthday candidate scheduler using client-local dates.
- Suppress deceased, opted-out, restricted, vulnerable or inappropriate recipients according to firm policy.
- Add preview, approval, quiet hours, dedupe, provider webhooks, delivery status and timeline entries.
- SMS copy must be configurable, respectful and must never reveal sensitive legal information.

### Milestone 7: documents, portal, time and money
- Versioned document repository, email capture adapter and secure sharing.
- Client portal with least-privilege invitations.
- Time capture, WIP, pre-bills and invoices.
- Design legal accounting as a separately tested double-entry subsystem with immutable postings and controlled reversals.

### Milestone 8: AI and insights
- Permission-filtered retrieval, source citations, prompt/version audit, no cross-firm data and mandatory review for generated legal work.
- Operational dashboards and exportable reports.

## Coding standards
- TypeScript strict mode; no `any` without justification.
- Route handlers call application services; business rules live in domain/application modules.
- Repository methods require `TenantContext`.
- Prefer transactions for aggregate changes and outbox writes.
- Unit-test business rules; integration-test API, Prisma and queues; Playwright-test critical user journeys.
- All queues use exponential backoff, bounded attempts, deduplication and dead-letter visibility.
- Never expose S3 object keys directly to clients.
- Validate uploaded MIME type, extension, hash and malware-scan state.

## Definition of done for every module
- Working UI, API, domain rules, database migration, seed data, permission tests, audit tests, error states, accessibility checks, observability and documentation.
- No placeholder comments such as “implement later” in production paths.
- Include screenshots and a migration note in the pull request.

## Deliverables
1. Updated production code.
2. Prisma migrations and backfill scripts.
3. OpenAPI description for public/internal APIs.
4. Architecture diagrams and ADRs.
5. Test suite and coverage report.
6. Deployment/runbook and rollback plan.
7. Security and privacy threat model.
8. Demo data that contains no real personal data.

Begin by inspecting the repository. Do not rewrite blindly. Present the proposed file-by-file change plan before modifying code, then implement one milestone at a time and run validation after each milestone.
