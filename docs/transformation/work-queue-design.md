# Work Queue — Design (Milestone 2B)

## Purpose
The Work Queue (`/work`) answers, for the signed-in user and their firm: what needs me now, what is
due soon, what is overdue, what awaits approval, what has failed/become exceptional, and what recently
completed. It surfaces **priorities, not totals**, with explicit legal status language.

Gated by `new_app_shell` AND `work_queue_v2` (both default OFF). When either is OFF, `/work` shows a
safe "not enabled" state (never a 404, never mock data) and existing pages are unaffected.

## Supported work-item types
Aggregated from existing models only (no new workflow engine):
- **key-date** — `KeyDate` (owner, due date, status; overdue/breach/confirmation).
- **direction** — `Direction` (`PENDING_REVIEW` → approvals; `DRAFT`/`AMENDED` → confirmation needed; `CONFIRMED` → completed).
- **bundle** — `Bundle` with `status = FAILED` (exceptions).
- **notification** — unread `Notification` for the authenticated user only.

Views: **My Work · Due Soon · Overdue · Approvals · Exceptions · Completed**. Each mapped item is
tagged with the views it belongs to; counts are computed across all mapped items.

_Deferred (data not yet modelled):_ time/billing tasks, matter-inactivity signals, escalation events
(no relation/firm_id), calendar events as distinct work (folded into key dates/directions).

## Server-side view model
`src/lib/work-queue/` — `types.ts`, `status.ts` (pure date/priority/sort helpers), `build.ts`
(`buildWorkQueue(deps, filters)`), `filters.ts` (param validation). The API route
`GET /api/work` builds it from the authenticated `TenantContext`; the client page only fetches and
renders. Prisma never runs client-side. Raw rows are never returned — only the explicit
`WorkQueueItem` shape.

## Sorting and prioritisation
`compareWorkItems`: critical/overdue first (priority rank), then soonest due date, then title. Priority
is derived (`derivePriority`): failure/breach/overdue → critical; due-soon → high; otherwise normal.
Day-level date labels use UTC boundaries for deterministic phrasing ("Overdue by 2 days", "Due today").

## Filters
URL search params (`view`, `priority`, `search`, `limit`) so views are shareable. `parseWorkQueueFilters`
validates against allow-lists, bounds `limit` to 100, caps `search` to 100 chars, and **never reads
`firmId`**. Unknown values fall back to safe defaults. Material filtering is server-side.

## Permissions
Every authenticated firm user may read the queue. User-specific signals (unread notifications, "My
Work" owned key dates) are scoped to the authenticated `userId`. There are no finance/admin work items
in this milestone, so none are exposed. Tenant scope comes only from the verified context.

## Tenant handling
All matter-owned sources are filtered via `matter: { firmId }`; notifications via `userId`. A
client-submitted firm/user id is never trusted. Cross-firm rows cannot appear because the firm filter
is always applied server-side.

## Responsive behaviour
A single responsive card list (`WorkItemCard`) — stacks on mobile, becomes a row on ≥sm. No wide table
forced onto phones. Long references/titles wrap. Filters and tabs remain operable on mobile. No
horizontal overflow at 375–1440px.

## Empty and error states
Loading (accessible spinner), per-view empty copy, safe error (`InlineAlert`, no stack/Prisma detail),
"no results for filters" with a clear-filters action, and a **partial-data** warning when one source
fails (`degradedSources`) — the queue still renders the sources that succeeded.

## Mobile-app relevance
The `GET /api/work` endpoint is Bearer-authenticated and returns a lean, explicit view model with
stable fields and action deep-links — directly reusable by a future mobile client (per the mobile-API
readiness assessment). No RSC-internal coupling.
