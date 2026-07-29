# Compliance Hold Policy (Milestone 3O, s.7)

Policy-controlled operational holds that can prevent sensitive actions until an
authorised reviewer releases them.

## Hold types

`ONBOARDING_INCOMPLETE`, `SANCTIONS_REVIEW_REQUIRED`, `AML_REVIEW_REQUIRED`,
`SOURCE_OF_FUNDS_REQUIRED`, `COMPLIANCE_ESCALATED`.

## Controls a hold can block

`MATTER_OPENING`, `ENGAGEMENT_COMPLETION`, `FUNDS_RECEIPT`,
`CLIENT_MONEY_MOVEMENT`, `EXTERNAL_COMMUNICATION`.

## Firm-approved policy, not a universal rule

Which controls each hold blocks is a FIRM-APPROVED policy definition
(`HoldPolicyDefinition`), not a universal legal rule hard-coded in the platform.
`DEFAULT_HOLD_POLICY` is a conservative EXAMPLE a firm may adopt or override. This
respects the Constitution's rule against hard-coding universal legal outcomes.

Example (default) mapping:

| Hold | Blocks |
| --- | --- |
| ONBOARDING_INCOMPLETE | matter opening, engagement completion |
| SANCTIONS_REVIEW_REQUIRED | all five controls |
| AML_REVIEW_REQUIRED | matter opening, engagement, funds receipt |
| SOURCE_OF_FUNDS_REQUIRED | funds receipt, client-money movement |
| COMPLIANCE_ESCALATED | all five controls |

## Evaluation

`evaluateControl(control, activeHolds, policy)` returns whether an action is
permitted and which holds block it. `blockedControls(activeHolds, policy)` returns
the full blocked set. These gate the relevant operational services (matter opening,
funds receipt, etc.) — the AI never releases a hold and never moves client money.

## Release

`evaluateHoldRelease` fails closed unless a HUMAN with `compliance.recordDecisions`
supplies a reason. The service layer performs the release inside a transaction and
records an immutable audit entry (reviewer, reason, timestamp). A released hold is
never silently re-applied; a new situation is a new hold.

## Status in 3O

Hold policy, control evaluation and the gated release are implemented and tested.
Persisting holds (the `ComplianceHold` model) and wiring the gates into the live
matter-opening / funds services is part of staging enablement.
