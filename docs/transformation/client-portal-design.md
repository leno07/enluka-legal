# Client Portal — Design (Milestone 3M, s.12)

A client experience that is visually and structurally distinct from the internal
application, built entirely on the safe client projection.

## Screen contract

- **User**: client (persona CLIENT).
- **Purpose**: show the client what is happening on their matter and what is needed from them.
- **Primary decision**: is there anything I need to do?
- **Primary action**: complete a requested action, upload a document, message the team, pay an invoice.
- **Server data sources**: the restricted `client-projection` only — never internal records.
- **Permissions**: `client.portal` (CLIENT only); contact-scoped within the firm.
- **Human-review rules**: the client sees only approved content; nothing here is AI-actioned.
- **Audit**: safe portal access events; no confidential detail logged.

## Navigation

Home, My Matters, Messages, Documents, Actions, Appointments, Payments, Help and
Support, Profile and Privacy. (Messages, Actions, Appointments, Payments and Help
are reserved routes in 3M — present in navigation, delivered in a later part.)

## Home content (from the projection)

Matter at a glance, approved current stage, most recent approved update, what
happens next, actions required, upcoming appointments, requested/awaiting-signature
documents, secure messages, payments where authorised, contact the legal team.

## Never exposed (enforced by the projection)

Internal notes, internal chronology, staff comments, internal risk flags, conflict
information, internal billing narratives, privileged/unapproved documents, AI
incidents, model reasoning, and any other client's information. The projection is
built by allow-listing approved fields, so a new internal field added upstream
cannot leak.

## Distinctiveness

The client shell uses the portal navigation set and simpler density; it is not the
internal role-workspace shell. The client AI assistant (next doc) is the only AI
surface, and it too reads only the projection and approved sources.
