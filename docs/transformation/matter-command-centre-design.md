# Matter Command Centre — Design (Milestone 2B)

## Information architecture
One governed workspace on the existing matter route (`/matters/[matterId]`), gated by `new_app_shell`
AND `matter_command_centre` (both default OFF). OFF preserves the existing matter workspace. A dedicated
server-built view model (`GET /api/matters/[matterId]/command-centre`) feeds a client wrapper that
handles loading / safe-not-found / error states.

Desktop: a header, a primary content column, and a persistent contextual rail. Mobile: header → Matter
Pulse → sections stacked (the rail becomes inline sections); no permanent sidebar on small screens.

## Matter header
Reference, title, client, status (badge + text), court/case/judge, responsible owner (or "Unassigned"),
opened date, last-activity, and archived state. Breadcrumb back to Matters. Two primary actions
(Directions, Documents) reuse existing sub-routes; secondary actions are not crowded into the header.
No destructive action without confirmation (none introduced here).

## Main-column sections
- **Today & next actions** — most important actionable items first (overdue key date, direction needing
  confirmation, failed bundle, missing owner). Empty state when clear.
- **Recent chronology** — reverse-chronological, built from **domain records** (directions/key dates/
  documents/bundles), not raw audit rows, with explicit labels and links. Bounded to 15.
- **Directions & key dates** — status, due labels, confirmation state.
- **Documents & bundles** — recent documents and bundle statuses; failed bundles flagged.
- **Communications** — explicit "arrives in a later milestone" (no comms model beyond notifications).
- **Financial position** — permission-aware: authorised users see an explicit "not yet available"
  message; others see "Restricted". No zero or fabricated totals.

## Matter Pulse integration
Reuses the 2A `MatterPulse`, independently controlled by `matter_pulse`. Fed from real matter/task/
key-date/bundle data: urgency (overdue/failed → high; due-soon → medium; else low), next confirmed
deadline (or "None confirmed"), open tasks, `neutral` client signal (no supported field; never
AI-derived), unresolved approvals, and risk flags. WIP shows as restricted/unavailable — no financial
subsystem exists yet, so no figure is fabricated. If `matter_pulse` is OFF, the Command Centre remains
fully usable.

## Permission rules
`canViewFinancials = canSeeFinance(role)` (solicitor+). The financial section and Pulse WIP respect it;
financial figures are never fabricated. All other sections are visible to any authorised firm member.

## Tenant enforcement
The matter is loaded with `findFirst({ where: { id, firmId } })`; a cross-firm or missing id returns
`null` → the API's existing safe **404**, never revealing another firm's matter. Related queries are
scoped through the firm-verified parent matter and bounded (25 list / 10 doc / 15 chronology). No raw
sensitive or audit fields are returned; the view model is explicitly shaped.

## Activity and chronology design
Derived from domain records to avoid exposing audit internals or presenting audit metadata as editable
content. Sorted reverse-chronologically, bounded, each entry links to the relevant sub-route. No client
names/descriptions are logged.

## Responsive behaviour
Desktop two-column grid (`lg:grid-cols-[1fr_20rem]`) collapses to a single column with the rail inline
below on mobile. Long references, titles and document names wrap/break safely. Critical status is never
hidden on small screens. No horizontal overflow 375–1440px. 200% zoom supported.

## Empty and error states
Loading (page spinner), safe **not found** (cross-firm/missing → neutral state + link back), recoverable
error (`InlineAlert`, no stack detail), and per-section empty states (no actions, no chronology, no
directions/key dates, no documents/bundles). A single failed section does not blank the whole page.

## Deferred capabilities
Party graph, undertakings, approvals workflow, editable chronology, document comparison/OCR/AI summaries,
communications/portal messaging, real time & money / WIP, and workflow authoring.

## Future Client 360 relationship
The header's client display and (future) party graph are the seam for Client 360 (Milestone 2C+): the
`clientDisplayName` here becomes a link into a contact/client profile once the `Contact` entity exists
(tracked in the tenant-model inventory and database-migration plan).
