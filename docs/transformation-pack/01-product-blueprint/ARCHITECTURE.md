# Target Architecture

## Recommended deployment shape
Retain the current monorepo and incrementally evolve it into a modular monolith with event-driven boundaries. Do not prematurely split into microservices. Extract services only when scaling, security or release independence requires it.

```text
Browser / Mobile Web / Client Portal
            |
      Next.js App Router
  UI + BFF route handlers
            |
  Application Service Layer
            |
  Domain Modules + Policy Engine
            |
  Prisma / PostgreSQL
            |
 Outbox Events -> BullMQ -> Workers
            |
S3, Redis, Email, SMS, Payments, M365, AI
```

## Runtime processes
1. `web`: Next.js UI, server components and API/BFF.
2. `worker`: BullMQ processors for long-running and scheduled work.
3. `scheduler`: repeatable jobs for deadline scans, birthday dispatch, stale-matter monitoring and reconciliation.

## Domain boundaries
- Identity & Tenancy
- Clients & Relationships
- Intake & Conflict
- Matters & Parties
- Documents & Knowledge
- Workflow, Tasks & Approvals
- Court Orders & Deadline Intelligence
- Time, Billing & Legal Accounting
- Communications & Client Portal
- CRM, Loyalty & Campaigns
- Compliance, Risk & Audit
- Reporting & Data Products
- AI Orchestration
- Integration Hub

## Cross-cutting controls
- Firm scoping on every aggregate.
- PostgreSQL row-level security as defence in depth.
- Permission policies evaluated server-side.
- Transactional outbox for reliable event publication.
- Idempotency keys on write APIs and workers.
- Immutable audit events for material actions.
- Encryption envelope for highly sensitive fields.
- Observability with structured logs, traces, metrics and job dashboards.

## Multi-tenancy
Use `firm_id` on all tenant-owned records. Add composite indexes beginning with `firm_id`. Every repository method must require a tenant context. Add RLS policies in production to prevent accidental cross-firm access.

## Event-driven pattern
A database transaction writes both domain changes and an `outbox_event`. A dispatcher publishes the event to BullMQ. Consumers are idempotent and record completion in `processed_events`.

## Storage
- `documents-private`: original matter documents.
- `generated-private`: bundles, invoices, exports and AI drafts.
- `portal-shared`: time-limited, encrypted client-sharing artefacts.
- Malware scanning and MIME verification before documents become available.

## Search
Use PostgreSQL full-text search initially. Add OpenSearch only after measured need. AI retrieval uses a separate, permission-filtered chunk index with document version provenance.
