# Compliance Domain Model (Milestone 3N, s.4)

The smallest additive domain model needed for internal compliance workflow. One
additive migration (`20260729120000_add_compliance_domain`), generated offline and
NOT applied to any database.

## Principles

- `firmId` on every record; firm-leading indexes; scalar references only (no
  cross-firm relations).
- No provider secrets; no raw identity-document content.
- No field auto-decides an outcome — a human records every decision.
- Compliance decisions are append-only (immutable history).
- Every screening records its input snapshot, source-snapshot reference, policy
  version and matching-rules version.

## Models

| Model | Purpose | Notes |
| --- | --- | --- |
| `ComplianceCase` | A unit of compliance work | type + status enums; may block matter opening; escalation flag |
| `ComplianceSubject` | The person/organisation screened | holds a screening-input snapshot, never raw ID documents |
| `ComplianceCheck` | An identity/AML/PEP/sanctions/SoF/BO check | status enum; optional provider check reference |
| `SanctionsScreening` | A screening run | 10-state status; source snapshot ref; matching-rules version; input snapshot; stale-after |
| `SanctionsMatchCandidate` | A potential match | separate source Unique ID + regime; matching/contradictory/missing fields as JSON |
| `ComplianceDecision` | A recorded decision | APPEND-ONLY (no updatedAt); reviewer + timestamp; policy + rules + source-snapshot refs; audit ref |
| `ComplianceInformationRequest` | A request for more information | status enum |
| `OnboardingCase` | A client-onboarding case | client-facing status enum; current stage |
| `OnboardingTask` | A task within onboarding | status enum; optional provider check |
| `ProviderCheckReference` | Reference to an external check | opaque external reference only; NO secrets, NO documents |
| `CompliancePolicyVersion` | An immutable policy version | unique (firm, key, version); never mutated |

## Enums

`ComplianceCaseType`, `ComplianceCaseStatus`, `ComplianceSubjectKind`,
`ComplianceCheckType`, `ComplianceCheckStatus`, `SanctionsScreeningStatus` (the ten
states), `SanctionsCandidateStatus`, `ComplianceDecisionOutcome`,
`ComplianceInformationRequestStatus`, `OnboardingCaseStatus` (client-facing),
`OnboardingTaskStatus`, `ProviderCheckStatus`.

## Immutability and audit

`ComplianceDecision` has no update path: a change of position is a NEW decision
row, so the decision history is tamper-evident by construction.
`CompliancePolicyVersion` rows are never modified. Material actions are audited
through the existing audit service using generic actions (CREATE/UPDATE/ESCALATE/
CONFIRM/GENERATE); no enum change to `AuditAction` was needed, keeping the
migration purely additive.

## Migration safety

`prisma migrate diff` (old schema -> new schema) produced 12 `CREATE TYPE` + 11
`CREATE TABLE` + indexes, with ZERO destructive statements. It has not been applied
to demo or production (stop condition). Applying it later is a controlled,
separately-authorised step.
