# Client Onboarding Provider Contract (Milestone 3N, s.9, s.10)

Provider-neutral electronic client-onboarding architecture, implemented with a
deterministic FAKE provider in 3N.

## Workflow (s.9)

```
Enquiry -> duplicate search -> conflict search -> identity information
        -> sanctions screening -> PEP check -> AML risk review
        -> beneficial ownership -> source of funds -> source of wealth (where required)
        -> engagement documentation -> approval -> matter opening
```

No regulatory outcome is hard-coded; each gate is decided by an authorised human.

## Contract

`ClientOnboardingProvider`: `createWorkspace`, `getWorkspaceStatus`,
`requestIdentityCheck`, `requestAmlCheck`, `requestSourceOfFunds`,
`cancelWorkspace`, `verifyWebhook`. All references are opaque; no provider secrets
or raw identity documents pass through the types. Inbound webhooks are UNTRUSTED
until verified.

## Fake provider

`FakeOnboardingProvider` performs no network I/O, holds no identity data, and
derives references deterministically. Its `verifyWebhook` uses a real HMAC-SHA256
constant-time comparison and rejects missing signatures, invalid signatures and
tampered bodies; it surfaces an `eventId` so the caller can reject replays.

## Client-facing status (s.9)

Internal progress maps to coarse client statuses: `ACTION_REQUIRED`,
`UNDER_REVIEW`, `MORE_INFORMATION_REQUIRED`, `COMPLETED`, `CONTACT_THE_FIRM`. The
client-safe projection (`projectOnboardingForClient`) allow-lists safe fields, so
sanctions candidates, PEP results, conflict results, internal risk scores, reviewer
notes and escalation reasons never reach the client.

## Audit and human review

Provider check requests and verified events are auditable with safe metadata only
(no documents, no credentials, no raw webhook secrets). Every material onboarding
decision is a human decision recorded in the compliance domain.
