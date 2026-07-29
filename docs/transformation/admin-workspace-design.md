# System Administrator Workspace — Design (Milestone 3M, s.8)

## Screen contract

- **User**: platform/system administrator (persona SYSTEM_ADMIN, from ADMIN).
- **Purpose**: operate and govern the platform on aggregate, non-confidential signals.
- **Primary decision**: is anything unhealthy, failing or requiring governance action?
- **Primary action**: open the failing area (health, users, flags, AI governance, audit).
- **Supporting actions**: search audit; view feature-flag state; view AI provider/kill-switch.
- **Server data sources**: platform health aggregates, AI governance posture, access summary. NEVER matter content.
- **Permissions**: `platform.operations`, `platform.userAccess`, `platform.featureFlags`, `platform.auditSearch`, `platform.integrations`, `ai.governanceOperations`.
- **Human-review rules**: n/a (no AI generation here); the administrator cannot approve AI output (no review capability).
- **Audit**: user/access changes, flag views and audit searches are audited via existing events.
- **States**: operational / degraded / unavailable / policy-restricted / action-required, rendered as text.
- **Mobile**: single-column stack; health and action-required first.
- **Accessibility**: text-based service states; labelled regions; keyboard reachable.

## Sections (view model)

1. **Platform health** — web, worker, scheduler, malware scanner, queue backlog, failed jobs.
2. **AI governance** — kill-switch state, provider mode, failed runs, open incidents.
3. **Users and access** — totals, active users, pending invites.
4. **Matter oversight** — **policy-restricted by design**. A system administrator is
   shown an explicit restriction, never matter content. This is the visible proof
   of the administration/confidentiality separation.

## Explicitly excluded

Matter documents, notes, chronology, client identity evidence, legal-hold
authority, confidential AI outputs, compliance decisions, financial permissions.
Where genuine technical support access is one day needed, it must be a future
break-glass process (time-limited, reasoned, approved, auditable, revocable,
visible to firm authority) — never unrestricted impersonation, and not built in 3M.
