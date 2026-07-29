# Electronic Onboarding Integration (Milestone 3O, s.8, s.9)

The electronic client-onboarding integration architecture and its status.

## Provider-neutral contract (from 3N)

Onboarding orchestration depends on `ClientOnboardingProvider`
(createWorkspace, getWorkspaceStatus, requestIdentityCheck, requestAmlCheck,
requestSourceOfFunds, cancelWorkspace, verifyWebhook). Only opaque references,
statuses and verified events cross the boundary; no provider secrets or raw
identity documents.

## Fake provider (usable now)

`FakeOnboardingProvider` performs no network I/O, holds no identity data, and
verifies webhooks with a real HMAC-SHA256 constant-time comparison — rejecting
missing/invalid signatures and tampered bodies, and surfacing an `eventId` for
replay rejection. It fully exercises the orchestration and webhook paths without a
vendor.

## InfoTrack eCOS — BLOCKED (s.8)

`InfoTrackEcosAdapter` remains a typed placeholder that throws. Per Section 8, no
live adapter is implemented because the prerequisites are absent. Before ANY live
implementation, all of these must exist (mirrored in `INFOTRACK_PREREQUISITES`):
signed commercial arrangement, technical documentation, sandbox credentials,
webhook-signing specification, supported checks, data-processing terms,
data-location review, retention policy, incident process, service-level
expectations, cost model, termination/export process. **These were not available
in 3O; the blocker is reported, not worked around.** No fields or endpoints were
invented.

When implemented, the live adapter must provide: workspace creation, status
retrieval, identity checks, AML/PEP checks where supported, source-of-funds and
source-of-wealth requests where supported, webhook verification, replay protection,
idempotency, provider-status mapping, cancellation, audit and safe error handling.

## Client onboarding experience (s.9)

Client-facing tasks: questionnaire, identity information, identity verification,
beneficial ownership, source of funds, source of wealth (where required),
client-care documents, e-signature (where supported), plus missing-information and
status. Client visibility flows through the 3N leak-proof projection and the coarse
client statuses (`ACTION_REQUIRED`, `UNDER_REVIEW`, `MORE_INFORMATION_REQUIRED`,
`COMPLETED`, `CONTACT_THE_FIRM`).

The portal never exposes sanctions candidates, PEP details, conflict results,
internal risk scores, reviewer notes or escalation reasons — enforced by the
allow-list projection, not by asking the model to be careful.

## Status in 3O

Contract + fake provider + task catalogue + client-safe projection: implemented and
tested. Live InfoTrack (or any approved provider): BLOCKED pending prerequisites.
