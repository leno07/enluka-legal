# Practice Administrator Workspace — Design (Milestone 3M, s.9)

## Screen contract

- **User**: firm operations lead (persona PRACTICE_ADMIN, from PARTNER/SUPERVISOR/COLP).
- **Purpose**: run firm operations — see where the firm must intervene.
- **Primary decision**: which matters, deadlines or service exceptions need action now?
- **Primary action**: open the exception (matter, deadline, failed bundle, overdue update).
- **Supporting actions**: review AI operations; view financial exceptions; open Control Centre.
- **Server data sources**: firm operations aggregates, AI operations posture, financial exceptions. Per-matter confidential content still flows through ordinary matter-access checks, never from admin authority.
- **Permissions**: `firm.operations`, `firm.financialOversight`, `ai.governanceOperations`, plus the legal capabilities the senior role already holds.
- **Human-review rules**: high-risk AI approval available (holds `ai.reviewHighRisk`).
- **Audit**: existing firm/matter/AI audit events.
- **States**: explicit availability; action-required when interventions exist.
- **Mobile**: exceptions first; AI operations and finance collapsible.

## Sections (view model)

1. **Firm operations** — matters requiring intervention, overdue work, unconfirmed
   deadlines, inactive matters, overdue client updates, failed bundles/uploads/scans,
   service-level exceptions. Gated on `firm.operations`.
2. **AI operations** — high-risk output awaiting review, rejection trend, citation
   failures, failed prompts, open incidents, kill-switch state. Gated on
   `ai.governanceOperations`.
3. **Financial exceptions** — WIP over threshold, aged unbilled. Gated on
   `firm.financialOversight`; only aggregates, not per-matter ledgers.

## Boundary

Confidential matter content is never exposed beyond the user's own matter
permissions. The workspace shows firm-level operational signals; drilling into a
matter goes through the ordinary Matter Command Centre and its access checks.
