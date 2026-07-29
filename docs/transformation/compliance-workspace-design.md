# Compliance Workspace — Design (Milestone 3N, s.3, s.5)

The Compliance Officer workspace and its screens. Original to Enluka; no competitor
layout, wording or workflow is copied.

## Persona and entitlement

The `COMPLIANCE_OFFICER` persona (upgraded from the 3M `COMPLIANCE_OFFICER_READY`
placeholder) is a SECONDARY workspace: a compliance-entitled user keeps their
primary persona for day-to-day work and additionally operates the Compliance
Workspace. Entitlement is derived only from the trusted role
(`buildComplianceWorkspaceContext`, gated by `isComplianceReady`) and covers MLRO /
Deputy MLRO / COLP / authorised compliance staff (COLP and PARTNER in the current
role set). It returns null for System Administrators and ordinary roles — failing
closed. Administration never inherits compliance authority.

## Capabilities

`compliance.viewCases`, `reviewSanctions`, `requestInformation`, `recordDecisions`,
`escalateMlro`, `viewIdentityStatus`, `viewPepStatus`, `viewSourceOfFunds`,
`managePolicies`, `viewAuditEvidence`, plus `platform.auditSearch` and
`ai.governanceOperations`. It is compliance-only: no matter content, finance,
legal-hold or high-risk-AI capability. The material compliance capabilities are on
the admin-exclusion list, so a System Administrator can never hold them.

## Navigation (s.5)

Compliance Overview, New Client Onboarding, Sanctions Review, PEP Review, AML and
Identity Checks, Source of Funds and Wealth, Ongoing Monitoring, Expiring Evidence,
Compliance Incidents, Provider Health, Policies and Configuration, Audit Evidence.
In 3N the Overview, Onboarding and Sanctions Review are delivered with fixtures;
the rest are planned. Live sanctions/AML/onboarding data is never connected.

## Overview sections (view model)

- **Sanctions review** — screenings awaiting review, potential matches, screening
  failures, stale screenings (gated on `reviewSanctions`).
- **New client onboarding** — cases awaiting information, identity checks pending,
  source-of-funds requests.
- **Escalations and blocked matters** — escalated to MLRO, matters blocked from
  opening.
- **Provider health and ageing** — provider failures, review ageing.

Each section carries an explicit availability, so "nothing outstanding" is never
confused with "could not load". Confidential detail is shown only to the entitled
officer; ordinary dashboards never surface compliance results.

## Human review

Every material compliance step is a human decision. The AI may explain a candidate
(elsewhere) but never clears or confirms. Bulk clearance is not offered.
