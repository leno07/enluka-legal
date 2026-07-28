# Private Matter AI — Governance Policy

## Principles

1. Confidentiality and tenant isolation first. AI context is permission-filtered and firm-scoped; a cross-firm context chunk is refused and recorded as a high-severity incident.
2. Human accountability. Every material output requires human review before reliance or action. The model proposes; a person decides.
3. Evidence and provenance. Every material statement is source-linked to an authorised document version, or the output states that evidence is unavailable.
4. Least privilege. Role determines which tasks are permitted; CLIENT is never authorised for internal tasks.
5. Data minimisation. No provider secrets and no full document body are stored in AI records; telemetry excludes prompt and content.

## Risk classes and controls

| Class | Examples | Controls |
| --- | --- | --- |
| LOW | search, summary, metadata suggestion | Internal roles; review required; no action proposal. |
| MEDIUM | draft note/message, chronology proposal | Senior/legal-professional roles; review required; action proposal allowed. |
| HIGH | deadline candidate, billing proposal, external comms | Senior/finance roles only; review required; action proposal allowed but never auto-applied. |
| PROHIBITED AUTONOMOUS | money movement, conflict clearance, AML approval, filing, destruction, consent change | Never performed by the model under any configuration. |

The policy engine returns: allowed/denied, risk, approved models, context and output limits, retention days, human-review requirement, audit event, and whether save/action-proposal are permitted.

## Controls that are always on

- Kill switch (`AI_KILL_SWITCH`) disables all AI execution firm-wide, independent of flags, roles or policy. Refusals are recorded.
- Feature flags default OFF; children require the parent.
- Every run and every failure is recorded (`ai_runs`, `ai_incidents`). Failures record a sanitised category only.
- Audit events carry no prompt and no content.

## Retention

Artifact retention days are set per task by policy (30–365 days). Retention enforcement (scheduled deletion) is a later-milestone job; the field is recorded now.

## Review and re-verification

Standards, law and regulatory guidance change (UK GDPR/ICO, SRA, NIST AI RMF, OWASP). Re-verify the current official versions before any production enablement and record the version and date in the release evidence.
