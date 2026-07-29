# InfoTrack eCOS Integration Assessment (Milestone 3N, s.10)

An assessment of what a future InfoTrack eCOS (electronic client onboarding)
integration requires. In 3N the `InfoTrackEcosAdapter` is defined against the
provider-neutral contract but NOT implemented — it invents no endpoints and
performs no live calls. The `infotrack_ecos_integration` flag stays OFF.

## Why an adapter, not a direct binding

Domain logic depends on `ClientOnboardingProvider`, never on InfoTrack directly. A
provider can therefore be substituted, and the fake provider fully exercises the
orchestration and webhook-verification paths without any vendor dependency.

## Prerequisites before ANY live implementation

Live implementation must not begin until all are in place (`INFOTRACK_PREREQUISITES`
in code mirrors this list):

1. commercial agreement
2. API documentation
3. sandbox access
4. webhook-signing specification
5. supported checks (identity / AML / PEP / source of funds / …)
6. data-processing terms
7. data-location review
8. retention policy
9. incident process
10. service-level expectations
11. cost model
12. termination and export process

## Integration definition (to be completed in a later milestone)

Per the Constitution's integration rules, the live adapter must define:
authentication method, tenant scope, permission requirements, data sent/received,
retention, timeout, retry, idempotency, webhook verification, failure behaviour,
logging restrictions, audit requirements and a provider-substitution strategy.

## Data-protection posture

No raw identity documents are stored in Enluka; the provider holds identity
evidence and Enluka stores only opaque references, statuses and verified events.
Webhook secrets are injected server-side and never logged or persisted. This
posture is a precondition of any live integration.

## Status

Deferred. The adapter is a typed placeholder proving the contract fits; live
InfoTrack work is a separate, authorised milestone.
