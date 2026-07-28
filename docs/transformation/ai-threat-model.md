# Private Matter AI — Threat Model

Scope: the Milestone 3A governed foundation. Assets: client-confidential matter/document content, tenant isolation, provider credentials, the integrity of AI-derived artifacts.

| # | Threat | Vector | Mitigation (3A) |
| --- | --- | --- | --- |
| T1 | Cross-firm data exposure | Caller passes another firm's ids / context | TenantContext from server auth only; every query firm-scoped; context cross-firm guard refuses + records incident; citation scope validation. |
| T2 | Prompt injection | Malicious text inside a document instructs the model | Model is instructed to use only supplied sources; injection-resistance evaluator; output schema + citation validation; no tool/action execution from output. |
| T3 | Confidential leakage in logs/telemetry | Prompt or content written to logs | Telemetry excludes prompt/content; `redactSensitiveText`/`containsLikelySecret`; audit carries only event + ids; sanitised error categories only. |
| T4 | Citation fabrication | Model cites a source not in scope | `citation-validator` rejects the whole run; incident recorded. |
| T5 | Unapproved model / parameter injection | Client requests arbitrary model or provider params | Logical model keys only; catalogue approval in gateway; policy per-task model allow-list; provider params never taken from client. |
| T6 | Autonomous harmful action | Model tries to move money, file, create a deadline | Model has no write path to domain tables; store writes `ai_*` only; prohibited actions never performed; action proposals require human acceptance. |
| T7 | Cost / denial of wallet | Oversized context or runaway output | Context character budget before any provider call; per-task output-token cap; timeout + cancellation; usage recorded. |
| T8 | Privilege escalation | Lower-privilege role runs a high-risk task | Policy RBAC per task; CLIENT never authorised; governance restricted to supervisory roles. |
| T9 | Provider outage / failure surfaced unsafely | Raw provider error reaches the user | Gateway returns sanitised `PROVIDER_FAILURE`/`DEPENDENCY_UNAVAILABLE`; run marked FAILED; incident recorded. |
| T10 | Emergency stop needed | Live incident requires shutting AI off | Kill switch disables all execution regardless of flags; refusals recorded. |

Residual risks for later milestones: retrieval/RAG scope enforcement, provider-side data handling agreements, retention deletion job, and live-provider red-teaming before any production enablement.
