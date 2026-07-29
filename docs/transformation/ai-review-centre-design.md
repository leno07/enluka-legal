# AI Review Centre — Design (Milestone 3M, s.16)

A single governed place to decide the fate of AI output. It unifies what was
scattered across `/ai/reviews`, `/ai/deadlines` and `/ai/conflicts`.

## Scope

Conflict candidates, deadline candidates, client-update drafts, billing narratives,
document extractions, chronology proposals, task proposals, AI drafts and incidents.

## Filters (s.16)

Risk, task type, matter, reviewer, state, age, due date, provider, prompt version.
Filtering is a convenience over an always firm-scoped query, never a security
boundary. Types are defined by `ReviewCentreFilter`.

## Actions

Open evidence, edit, approve, reject, request information, assign reviewer, escalate,
compare revisions, inspect execution, inspect audit history.

## Risk-based approval (enforced)

`evaluateApproval` is the pure gate:

- **Entitlement** — standard (LOW/MEDIUM) output needs `ai.reviewStandard`;
  high-risk (HIGH) output needs `ai.reviewHighRisk`. A system administrator holds
  neither and can approve nothing.
- **High-risk requirements** — an approval reason AND an evidence-review
  confirmation. Missing either fails closed (`REASON_REQUIRED` /
  `EVIDENCE_REVIEW_REQUIRED`).
- **Bulk approval** — `canBulkApprove` returns false if any selected item is
  high-risk. High-risk output is approved one at a time, with reason and evidence.

Risk is taken from the single policy source (`policy-engine`), so the Review Centre
and the run pipeline always agree.

## Presentation

The shared AI components render every item's mandatory governance metadata, its
assumptions and omissions, and an accessible evidence drawer. High-risk items are
labelled as text, never colour alone. The card's Approve control is disabled unless
the parent confirms entitlement and (for high-risk) that the requirements are met;
the server re-checks on submit.

## What it never does

The Review Centre never lets the model approve or execute. Approval records a human
decision; execution is a separate, human-triggered, allow-listed service step,
audited. Prohibited autonomous actions have no path here.
