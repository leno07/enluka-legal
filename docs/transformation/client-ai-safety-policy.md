# Client AI Safety Policy (Milestone 3M, s.13)

The client-facing assistant is the client twin of the internal AI policy engine. It
is deliberately conservative: it reads only a restricted projection, does a small
set of explain/guide tasks, and turns anything unsafe into an offer to reach a
human. Implemented in `src/lib/ai/client-assistant-policy.ts` and enforced by
tests.

## Data it may read (only)

Portal-approved matter status, approved client updates, portal-visible documents,
approved client actions, approved appointments, approved payment information,
approved help content. Nothing else. Sources are validated against
`CLIENT_ASSISTANT_SOURCES`.

## What it may do

Explain approved status in plain English; summarise approved updates; help locate a
document; guide an upload; explain a requested action, an appointment or a payment
step; translate approved content; prepare a question for the legal team; escalate
to a human.

## What it must never do

Provide independent legal advice; predict outcomes; promise completion dates; reveal
internal notes, privileged content, conflict information or internal AI assessments;
alter a legal record; send a message without an approved workflow; access another
client or matter. These are refused and replaced with a safe escalation.

## Fail-closed behaviour

`decideClientAssistantOutcome(intent, lastUpdated)` returns an **escalation** for any
intent that is prohibited OR not on the permitted list (unknown intents fail
closed). Permitted intents return an **answer** carrying the mandatory disclosures.

## Mandatory disclosures (every answer)

```
Based on information approved for your portal.
Last updated: [date and time].
Contact your legal team for legal advice.
```

## Safe fallback (whenever it cannot answer safely)

```
Send this question to my legal team.
```

## Relationship to the projection

The assistant never sees internal data because its only matter input is the
`client-projection`, which allow-lists approved fields. Confidentiality is therefore
enforced by construction, not by asking the model to be careful.
