# Solicitor Workspace — Design (Milestone 3M, s.11)

## Screen contract

- **User**: solicitor (persona SOLICITOR, from SOLICITOR/SENIOR_SOLICITOR/TRAINEE).
- **Purpose**: surface the decisions only a solicitor can make.
- **Primary decision**: which deadlines, conflicts, communications and high-risk AI outputs need my judgement today?
- **Primary action**: confirm a deadline, clear a conflict (governed), approve/reject a draft, review high-risk AI.
- **Supporting actions**: Matter Copilot (ask this matter, what changed, summarise, find gaps/contradictions, chronology, draft update/correspondence/attendance note, prepare witness questions, suggest next actions/billing narrative, compare versions, explain risk).
- **Server data sources**: decision aggregates; matter content via matter access.
- **Permissions**: `matter.confidentialContent`, `matter.legalWork`, `finance.operations`, `ai.prepare`, `ai.reviewStandard`, `ai.reviewHighRisk`.
- **Human-review rules**: high-risk approval requires the high-risk capability, an approval reason and an evidence-review confirmation (see Review Centre).
- **Audit**: existing matter/AI/finance events.

## Sections (view model)

1. **Decisions required today** — deadlines to confirm, conflict candidates to
   clear, communications awaiting approval, drafts awaiting review, matters without
   a recent update, unrecorded billable activity.
2. **High-risk AI awaiting review** — available (holds `ai.reviewHighRisk`);
   action-required when items are pending.

## Pre-approval preview

Before any material proposal proceeds, the solicitor sees: records affected,
evidence, document versions, assumptions, omissions, risk classification, required
permission, external effect, reversibility and audit consequence. Controls: Edit,
Approve, Reject, Escalate, Request more information.

## Never autonomous

Filings, client-money movement, AML approval, document destruction, unreviewed
external communications, and final conflict clearance outside the governed workflow
are never automatic — the model proposes, the solicitor decides, an ordinary
service executes, and the action is audited.
