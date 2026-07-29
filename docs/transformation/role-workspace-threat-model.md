# Role Workspace Threat Model (Milestone 3M, s.19, s.21)

Scope: the workspace persona layer, role view models, AI Review Centre, client
projection and client AI assistant introduced in 3M. Priorities follow the
Constitution's decision order (confidentiality first).

## Assets

Client confidential/privileged content; matter data; tenant isolation; audit
integrity; financial and legal control; AI governance state.

## Trust boundaries

- Browser -> server: everything from the browser is untrusted (persona, role, ids).
- Retrieved content (documents, client messages, notes, emails, precedents) is
  untrusted DATA, never instructions.
- Provider boundary: only the model gateway talks to a provider; production is fake.

## Threats and mitigations

| # | Threat | Mitigation | Test |
| --- | --- | --- | --- |
| T1 | Browser claims a higher persona/role | Persona derived only from trusted TenantContext role; no persona input accepted | persona resolution tests |
| T2 | Administrator reads confidential matter content | SYSTEM_ADMIN capability set excludes matter/legal/finance/compliance; view model matter section policy-restricted | persona + view-model tests |
| T3 | Paralegal performs a material act (clear conflict, confirm deadline, post ledger) | `guardParalegalAction` refuses + escalates; capability gates | paralegal-prohibited tests |
| T4 | High-risk AI approved without authority/reason/evidence | `evaluateApproval` fails closed; bulk approval blocked for high-risk | review-centre tests |
| T5 | Client sees internal notes/chronology/conflict/billing/AI incidents | `client-projection` allow-lists approved fields; portal + client AI read only the projection | client-projection tests |
| T6 | Client AI gives legal advice / predicts outcome / leaks | Prohibited + unknown intents fail closed to escalation; mandatory disclosures | client-projection/policy tests |
| T7 | Prompt injection from uploaded documents, client messages, matter notes, emails, precedents | Retrieved content treated as data; governed pipeline; client AI limited to explain/guide on approved sources; **live injection suite deferred with live provider** | red-team harness (existing); see deferred |
| T8 | Cross-firm / cross-client access via a workspace | All data sources firm-scoped via TenantContext; client projection contact-scoped | existing tenant tests + view-model injection |
| T9 | Feature flag turns a capability on without its parent | Multi-parent gating in `isFeatureEnabled`; all default OFF | workspace-flags tests |
| T10 | Secrets/telemetry leak through AI components | Components render provenance only; no prompts, secrets, model params, cross-firm sources | component tests + code review |
| T11 | Kill switch bypassed | `isAiKillSwitchEngaged` short-circuits all runs regardless of flags/roles | existing kill-switch tests |

## Residual risks (accepted / deferred)

- **Legacy route admin matter access** (T2 at the legacy layer): the pre-3M
  permission matrix still lets ADMIN pass `matter.read`. Closed in the new workspace
  layer; legacy tightening is a separately-approved follow-up (security-closure s.8).
- **Live prompt-injection assurance** (T7): full adversarial injection testing runs
  against the live provider, which stays disabled in 3M. Deferred to the
  live-provider enablement milestone.
- **External monitoring**: recommended before any live rollout.
