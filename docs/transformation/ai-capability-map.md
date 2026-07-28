# Private Matter AI — Capability Map

## Feature flags (all default OFF; children require the parent)

| Flag | Parent | State in 3A |
| --- | --- | --- |
| `private_matter_ai` | — | Parent switch (foundation) |
| `ai_launchpad` | `private_matter_ai` | Governed Launchpad UI |
| `ai_matter_copilot` | `private_matter_ai` | Registered, not built |
| `ai_document_intelligence` | `private_matter_ai` | Registered, not built |
| `ai_actions` | `private_matter_ai` | Registered, not built |
| `ai_intake` | `private_matter_ai` | Registered, not built |
| `ai_billing` | `private_matter_ai` | Registered, not built |
| `ai_firm_intelligence` | `private_matter_ai` | Registered, not built |

Parent gating is enforced in `isFeatureEnabled`: a child never resolves true unless its parent does. Flags gate product capability only; they never weaken auth, RBAC or tenancy.

## Tasks, prompts and status

| Task | Prompt | Risk | Executable in 3A | Human review |
| --- | --- | --- | --- | --- |
| MATTER_SUMMARY | `matter_summary_v1` | LOW | Yes (fake provider) | Required |
| DOCUMENT_SUMMARY | `document_summary_v1` | LOW | Registered only | Required |
| MATTER_QUESTION | `matter_questions_v1` | LOW | Yes (3B, source-grounded via Matter Copilot) | Required |
| CLIENT_UPDATE_DRAFT | `client_update_draft_v1` | MEDIUM | Registered only | Required |
| CHRONOLOGY_PROPOSAL | — | MEDIUM | Not yet | Required |
| DEADLINE_CANDIDATE | — | HIGH | Not yet | Required |
| BILLING_PROPOSAL | — | HIGH | Not yet | Required |

## Approved models (logical keys)

| Model key | Provider | Notes |
| --- | --- | --- |
| `balanced-private` | anthropic | Default for most tasks |
| `fast-private` | anthropic | Low-latency low-risk tasks |
| `high-accuracy-private` | anthropic | HIGH-risk tasks (e.g. deadline candidate) |

Models are referenced by logical key throughout; the concrete provider model id is resolved server-side only.

## Role authorisation (summary)

- CLIENT: never authorised for internal AI tasks.
- All internal roles: LOW-risk summary/question.
- Senior reviewers (solicitor and above): client update, deadline candidate.
- Finance-capable roles: billing proposal.
