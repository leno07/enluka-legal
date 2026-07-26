# Client-Data Assessment (Milestone 2C1, Part A)

_A pre-implementation survey of how clients are represented today, before introducing a first-class
Contact model. No schema change is made in this document._

## How clients are represented today
Clients exist **only** as a required free-text field, `Matter.clientName` (`String @map("client_name")`,
`max 200`). There is no `Contact`/`Client` entity, no `clientId`, no `/clients` route, and no
`/api/clients`. Each matter carries its own client string; two matters for the same real-world client
are independent strings with no linkage.

## Every use of `Matter.clientName` (application code; generated client excluded)
| Location | Use |
|---|---|
| `prisma/schema.prisma:197` | Field definition (`clientName String @map("client_name")`). |
| `prisma/migrations/20260218194716_init/migration.sql` | `client_name` column (NOT NULL). |
| `prisma/seed.ts` (×4), `prisma/seed.sql`, `scripts/seed-neon.mjs` (×6) | Demo seed values. |
| `src/lib/validators/matter.ts` | `clientName` required on create, optional on update. |
| `src/app/api/matters/route.ts:32,84,93,165,167` | Create (write), reference generation input, list response. |
| `src/app/(dashboard)/matters/[matterId]/page.tsx:211,270` | Legacy matter page display + edit form. |
| `src/components/matters/matter-card.tsx:18,58` | Matter card display. |
| `src/components/matters/matter-form.tsx:55,120` | Create/edit form field. |
| `src/lib/work-queue/build.ts` | Read-only `matter.clientName` → `clientDisplayName` (2B). |
| `src/lib/matter-command-centre/build.ts` | Read-only `matter.clientName` → header client (2B). |

## Existing client-related routes and pages
None. The `Clients` nav item exists in the 2A shell as a **planned** ("Soon") entry; there is no
`/clients` page or API. Client data is only visible inside matter pages/cards.

## Current contact fields
None beyond the `clientName` string and the optional `clientReference` (a free-text client-side
reference, also on `Matter`). No email/phone/address/type for a client entity.

## Current tenant protections
`Matter` is firm-scoped (`firmId`, `@@unique([firmId, reference])`). Matter reads/mutations are
firm-scoped via the 1B/1C repository and routes. Since a client is just a string on a firm-scoped
matter, client data is implicitly firm-isolated — but there is no independent client record to scope.

## Existing duplicate-handling behaviour
None. Identical `clientName` strings within a firm are not detected, merged or de-duplicated. Whitespace/
case variations ("Aldgate Holdings" vs "aldgate holdings ") are distinct strings.

## Existing permissions
Matter create/update require `SOLICITOR`+ (per `permissions.ts`); read requires `PARALEGAL`+. There is
no separate client permission because there is no client resource.

## Existing audit behaviour
Matter create/update/archive are audited via `auditLog` (action + entity + old/new + IP/UA). Client
changes are captured only as part of the matter's `clientName` change; there is no client-entity audit.

## Risks of converting free-text client names
- **Different clients, same name.** Two real clients named "Smith" become one Contact if merged by name.
- **Same client, different spellings.** "Aldgate Holdings", "Aldgate Holdings Ltd", "aldgate holdings"
  are the same client but different strings — naive de-dup would either miss or wrongly merge them.
- **Person vs organisation ambiguity.** A free-text name gives no signal whether it is a person or an
  organisation; guessing risks mislabelling.
- **No contact detail.** Email/phone/address were never captured, so a backfilled Contact starts sparse.
- **Loss of provenance.** Overwriting `clientName` would destroy the original as-entered value.

## Potential duplicate names within the same firm
Likely for common surnames/organisations. The backfill must **not** merge on display name or email
alone; each distinct legacy string becomes a candidate Contact unless a human-reviewed deterministic
match exists.

## Backfill limitations
- Cannot reliably infer person/organisation → default to a safe classification and let review correct it.
- Cannot infer email/phone/address (never stored) → left blank ("not recorded").
- Cannot know cross-matter identity without human review → one candidate per distinct legacy string,
  linked only when unambiguous.
- Must never cross firm boundaries (each backfill run is single-firm).

## Fields that are not currently available
Contact type, email, phone, address, archive state, and any per-client identity — all introduced by the
new Contact model, all optional/nullable, none inferred.

## Recommended incremental migration approach
1. **Additive schema only:** add `Contact` + `ContactType` and an **optional** `Matter.clientId`; keep
   `Matter.clientName` unchanged (source of truth during transition).
2. **Dual-read display:** prefer the linked Contact's display name when present, else fall back to
   `clientName` (never rewrite `clientName`).
3. **Human-reviewed backfill:** dry-run per firm produces a report; one candidate Contact per distinct
   legacy name; link `clientId` only when unambiguous; never auto-merge on name/email.
4. **Flagged UI:** Client 360 behind `client_360` (+`new_app_shell`); OFF preserves all existing
   behaviour.
5. **Later:** consent/loyalty/relationship/AML models attach to `Contact` in future milestones.

## Guardrails (explicit)
- Identical client names are **not** treated as the same person automatically.
- Spelling is **not** silently corrected and records are **not** merged.
- `Matter.clientName` is **retained**; `Matter.clientId` is **optional**.
