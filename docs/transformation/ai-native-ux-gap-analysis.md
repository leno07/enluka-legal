# AI-Native UX Gap Analysis (Milestone 3M, s.3)

Where the current experience falls short of a mature, role-aware, AI-enabled legal
operating system, and how 3M closes each gap. Gaps are ranked by the decision
priority order (confidentiality first).

## Confidentiality and access

| Gap | Evidence | 3M closure |
| --- | --- | --- |
| Administrative authority grants confidential matter access | ADMIN passes `hasMinRole` matter checks | Capability model: SYSTEM_ADMIN holds no matter capability; view models and Review Centre enforce it; legacy-route tightening documented as a follow-up |
| No single, permission-scoped client projection | Portal composes internal reads ad hoc | `client-projection` allow-lists safe fields; portal and client AI share it |
| Client AI would risk leaking internal content | No client AI today | Client AI reads only the restricted projection and approved sources; unknown/prohibited intents escalate |

## Human review and governance

| Gap | Evidence | 3M closure |
| --- | --- | --- |
| AI review is scattered across pages | `/ai/reviews`, `/ai/deadlines`, `/ai/conflicts` | AI Review Centre: one governed queue with filters and risk-based approval |
| High-risk approval not consistently gated | Review service approves any REVIEW_REQUIRED artifact for a firm user | `review-centre` gate: high-risk needs the high-risk capability, an approval reason and evidence review; bulk approval prohibited for high-risk |
| AI metadata inconsistently surfaced | Varies by page | Shared AI components render the full mandatory metadata set everywhere |

## Role-shaped experience

| Gap | Evidence | 3M closure |
| --- | --- | --- |
| One dashboard and menu for every role | `nav-config` flat menu | Persona navigation + per-role view models answering each role's primary question |
| No platform-operations view separate from firm operations | Control Centre mixes both | System Administrator (aggregate ops) vs Practice Administrator (firm ops) personas |
| Paralegal prep vs solicitor decision not modelled | Shared queue | Paralegal workspace (prepare, escalate) and Solicitor workspace (decide, approve) with an explicit prohibited-action guard |

## Client experience

| Gap | Evidence | 3M closure |
| --- | --- | --- |
| Portal is a thin internal view | `/portal` structure | Distinct client navigation (Home, My Matters, Messages, Documents, Actions, Appointments, Payments, Help) and a governed client AI assistant with mandatory disclosures |

## Compliance readiness

| Gap | Evidence | 3M closure |
| --- | --- | --- |
| No architectural seat for compliance | COLP treated as generic senior | Compliance persona readiness: reserved navigation and capability boundary, with system administrators explicitly excluded; full workspace deferred to 3N |

## Explicitly NOT addressed in 3M (deferred by design)

Sanctions ingestion/matching, live AML/PEP/InfoTrack/Source-of-Funds integrations,
legal-research providers, and enabling the live AI provider. These belong to
3N-3P and are gated behind future, separately-approved milestones.
