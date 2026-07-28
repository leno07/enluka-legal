# Private Matter AI — Product Blueprint

## Purpose

Turn each matter into a governed workspace where a person can ask for a source-linked summary, a drafted update or a proposed action, and always sees where the answer came from and what still needs a human decision. The model assists; it never decides and never acts.

## Product promise

- Every AI answer is generated only from the firm's permission-filtered sources.
- Every material statement is source-linked, or the answer plainly states that evidence is unavailable.
- Every material output is reviewed by a person before it is relied on or acted upon.
- The model never writes to a domain table and never performs a legal or financial act.

## In scope (Milestone 3A)

- Governed foundation: feature flags, additive data model, model gateway, policy engine, prompt registry, run service.
- One executable capability: `matter_summary_v1`, source-linked, human-review-required.
- Enluka AI Launchpad (governed entry point, not an open chatbot).
- Read-only AI Governance Centre.
- Evaluation harness with fictional fixtures.

## Out of scope (later milestones)

- Document indexing / retrieval-augmented generation.
- Matter Copilot conversation.
- Model-created deadlines, autonomous task or domain mutation.
- External sending, AI billing posting.
- Production provider enablement and production deployment.

## Users and jobs

- Paralegal / solicitor: "summarise this matter from its sources so I can get oriented quickly."
- Senior solicitor / supervisor: "draft a client update or flag a deadline candidate for me to check."
- Supervisor / COLP / administrator: "show me the firm's AI posture, usage and incidents."

## Guardrails that define the product

The nine prohibited autonomous actions (move client money, post ledgers, clear conflicts, approve AML/KYC, submit filings, destroy documents, change consent, send external advice, create deadlines) are never performed by the model. They may only ever be *proposed* to a human, and only where policy allows an action proposal.
