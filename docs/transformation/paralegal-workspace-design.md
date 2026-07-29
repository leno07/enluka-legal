# Paralegal Workspace — Design (Milestone 3M, s.10)

## Screen contract

- **User**: paralegal (persona PARALEGAL).
- **Purpose**: organise the paralegal's day and offer governed AI preparation.
- **Primary decision**: what is due, and what should I prepare next?
- **Primary action**: open a task, classify a document, validate a date, or request AI preparation.
- **Supporting actions**: escalate a draft to a solicitor; record time.
- **Server data sources**: workload aggregates (tasks, documents, dates, drafts, time).
- **Permissions**: `matter.confidentialContent`, `matter.legalWork`, `ai.prepare`, `ai.reviewStandard`. **Not** `ai.reviewHighRisk`, `finance.operations`, `matter.legalHoldAuthority`, `compliance.decisions`.
- **Human-review rules**: paralegal-prepared items reach `SOLICITOR_APPROVAL_REQUIRED`; high-risk approvals are restricted and escalate.
- **Audit**: existing task/document/AI events.
- **States**: action-required when overdue/unclassified/unvalidated items exist.

## Sections (view model)

1. **My work today** — tasks due/overdue, documents awaiting classification, dates
   awaiting validation, drafts awaiting solicitor, time not yet recorded.
2. **AI preparation** — governed capabilities offered (summaries, extraction,
   chronology, classification/naming, client-update draft, attendance note, billing
   proposal, conflict-party extraction). Gated on `ai.prepare`.
3. **High-risk approvals** — **policy-restricted**; handled by a solicitor.

## Prohibited actions (guarded)

A paralegal may never autonomously: clear a conflict, confirm a final court
deadline, send a high-risk communication, submit a filing, approve AML, post a
financial entry, move client money, release a legal hold, destroy a document, or
give final legal advice. `guardParalegalAction` refuses these and marks them for
escalation. Workflow states: `AI_PREPARED -> PARALEGAL_REVIEWED ->
SOLICITOR_APPROVAL_REQUIRED -> APPROVED | REJECTED -> EXECUTED`.
