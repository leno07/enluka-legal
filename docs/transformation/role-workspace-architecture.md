# Role Workspace Architecture (Milestone 3M, s.5, s.15)

How role-based workspaces are layered onto the existing Enluka LexSuite role and
permission system, without introducing a second authority model or trusting the
browser.

## Principle

Workspaces are a **presentation and orchestration** concept. Authorisation still
comes from the existing, server-verified chain: authenticated user -> TenantContext
-> RBAC -> matter access -> feature flags -> AI policy. A workspace never widens
that; it selects and shapes what an already-authorised user sees.

## Layers

```
Authenticated user (verified JWT)
  -> TenantContext { firmId, userId, role }         (trusted; never from browser)
     -> resolvePersona(role)                          workspace-persona-resolver
        -> WorkspacePersona                            6 personas
           -> capabilitiesFor(persona)                 workspace-capabilities (closed set)
              -> WorkspaceContext                        workspace-context (has(), requireCapability)
                 -> navigationFor(persona)               workspace-navigation (pure data)
                 -> role view models                     system-admin / practice-admin /
                    (capability-gated sections)          solicitor / paralegal / client
                    -> WorkspaceViewModel                 explicit availability states
```

## Personas and mapping

| Persona | Mapped from Role | Primary question |
| --- | --- | --- |
| SYSTEM_ADMIN | ADMIN | Is the platform healthy and governed? |
| PRACTICE_ADMIN | PARTNER, SUPERVISOR, COLP | Where must the firm intervene? |
| SOLICITOR | SOLICITOR, SENIOR_SOLICITOR, TRAINEE | What must I decide today? |
| PARALEGAL | PARALEGAL | What is my work, and what can AI prepare? |
| CLIENT | CLIENT | What is happening on my matter? |
| COMPLIANCE_OFFICER_READY | (readiness only) | Reserved for 3N |

Mapping is a total function over the Role enum and is derived only from the trusted
role. It is never influenced by request bodies, query strings, headers or storage.

## Capability model

A closed set of capabilities (`workspace-capabilities.ts`) is the vocabulary the
workspaces speak. The security posture lives in the persona -> capability map. The
decisive property: **SYSTEM_ADMIN holds no** `matter.confidentialContent`,
`matter.legalWork`, `matter.legalHoldAuthority`, `finance.operations`,
`ai.reviewHighRisk` or `compliance.decisions`. `compliance.decisions` is held only
by the reserved compliance persona. These are locked by tests.

## View-model contract

Every workspace returns a `WorkspaceViewModel` of sections. Each section carries an
explicit availability: `operational | degraded | unavailable | policy-restricted |
action-required`. This distinguishes "empty" from "could not load" from "withheld"
— a real confidentiality and operational distinction. Confidential sections are
built through `capabilityGatedSection`, which returns a `policy-restricted` section
(never the payload) when the capability is absent, so a workspace cannot leak by
forgetting a check.

View models take an injected data-source interface, not Prisma directly, so they
are pure and unit-tested without a database. The real data sources supply
firm-scoped, bounded, explicit-select DTOs and never raw Prisma rows, storage keys
or raw prompts.

## Feature-flag composition

All 3M capabilities are behind default-OFF flags with multi-parent gating:
`role_workspaces_v2` requires `new_app_shell`; the per-persona workspace flags
require `role_workspaces_v2`; AI workspace features require `private_matter_ai`; the
client AI assistant requires both `client_portal_v2` and `private_matter_ai`. Flags
never weaken auth, RBAC, tenancy, audit, legal hold or human review; OFF preserves
the last stable behaviour exactly.

## What is enforced where

- **Navigation** — presentation only. Hiding an item is never authorisation.
- **Capabilities** — shape the workspace; a defence-in-depth gate, not the only one.
- **RBAC / tenant / matter access** — the real boundary, unchanged, enforced in the
  services and routes every workspace calls.
