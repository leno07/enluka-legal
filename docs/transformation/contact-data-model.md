# Contact Data Model (Milestone 2C1)

## Current problem
Clients existed only as a required free-text `Matter.clientName`. There was no client entity, no cross-
matter identity, no contact detail, and no way to build a Client 360. See
[client-data-assessment.md](client-data-assessment.md).

## Contact model
A minimal, firm-owned first-class record (`prisma/schema.prisma`):
```prisma
enum ContactType { PERSON  ORGANISATION }

model Contact {
  id, firmId, type (default PERSON), displayName,
  firstName?, lastName?, organisationName?, email?, phone?, address? (Json),
  archivedAt?, createdAt, updatedAt
  firm Firm @relation(...)   matters Matter[]
  @@index([firmId, displayName])  @@index([firmId, email])  @@index([firmId, archivedAt])
  @@map("contacts")
}
```
All non-identity fields are optional — nothing is inferred. No consent, loyalty, vulnerability,
relationship-graph, AML/KYC, birthday or portal fields (all deferred).

## Matter relationship
`Matter` gains an **optional** `clientId String?` with a nullable relation `client Contact?`
(`ON DELETE SET NULL`), plus `@@index([clientId])`. Deleting a contact never deletes matters. The
relation is one Contact → many Matters, always within one firm.

## Why `clientName` remains
`Matter.clientName` is **retained** as the source of truth during transition. The linked Contact's
`displayName` is the *preferred* display when present; otherwise the app falls back to `clientName`.
`clientName` is never rewritten or deleted — original provenance is preserved and legacy callers keep
working.

## Tenant boundaries
`Contact.firmId` scopes every contact to a firm. The repository applies `firmId` to every read, write,
archive and matter-link; a client-submitted `firmId` is stripped on create and ignored elsewhere.
Cross-firm reads/updates/archives affect zero rows; cross-firm matter↔contact linking is refused. No
cross-firm relation exists. RLS is not used (later defence-in-depth).

## Duplicate-handling rules
- Identical client names are **not** treated as the same real-world person automatically.
- Contacts are **never** merged on display name or email alone.
- Backfill creates one candidate per distinct legacy string and links only unambiguous single-matter
  names (see the backfill guide). A same-named-but-unlinked count is surfaced as a review *hint*, never
  an auto-merge.
- No global uniqueness constraint on name or email (names/emails are not globally unique).

## Person vs organisation handling
`ContactType` distinguishes people from organisations; the form shows first/last name for people and an
organisation name for organisations. Backfill defaults to `PERSON` and never guesses the type from a
free-text string — review reclassifies.

## Indexes
`[firmId, displayName]` (list/search ordering), `[firmId, email]` (email lookup), `[firmId, archivedAt]`
(active/archived filtering), and `Matter[clientId]` (client→matters lookup).

## Archive behaviour
Soft archive via `archivedAt` (a timestamp). Archived contacts are excluded from the default "active"
list but findable under "Archived". Archiving does not change linked matters; the Client 360 flags an
"archived client with active matters" data-quality notice.

## Audit rules
Contact create/update/archive and matter-link are recorded via the existing `auditLog`, but with
**minimal metadata only** — action + entity + which *fields* changed (or a boolean), **never** the
client's name/email/phone. No client contact details are written to logs.

## Deferred fields and models
Consent (`CommunicationConsent`), communications/candidates/templates, loyalty/birthday, relationship
graph, vulnerability flags, AML/KYC, client-portal credentials, `dateOfBirth`, `timeZone`,
`preferredLanguage` — all deferred to later milestones (see `schema-additions.prisma` and the DB
migration plan).

## Future consent-centre relationship
When the consent centre lands, `CommunicationConsent` (and related models) will attach to `Contact` via
`contactId`, exactly the dependency the `schema-additions.prisma` blueprint assumes. This milestone
provides the `Contact` foundation those models require without implementing any of them.
