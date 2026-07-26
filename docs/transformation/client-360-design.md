# Client 360 — Design (Milestone 2C1)

## Purpose
A single, governed view of a client: who they are, the matters the firm runs for them, what needs
attention, recent activity, and data-quality gaps — read-first, permission-aware, firm-scoped.

## Information architecture
Behind `new_app_shell` AND `client_360` (both default OFF; OFF preserves existing behaviour).
- **Clients list** `/clients` — search + type + active/archived filters, client cards, create action.
- **Client 360** `/clients/[clientId]` — header, overview, matters (attention first), recent activity,
  contextual rail (contact details + data-quality). Create/edit at `/clients/new`, `/clients/[id]/edit`;
  archive via a confirmation dialog on the 360 page.
- Desktop uses a two-column layout; on mobile the rail becomes inline sections.

## View model
Server-built (`src/lib/client-360/`):
- `list.ts` → `ClientListViewModel` (bounded, grouped-query counts, no N+1).
- `build.ts` → `Client360ViewModel` (`client`, `matterSummary`, `matters`, `recentActivity`,
  `contactQuality`).
APIs (`/api/clients`, `/api/clients/[clientId]`, `/api/matters/[matterId]/client`) build these from the
trusted `TenantContext`; client pages only fetch and render. No raw Prisma rows or audit payloads reach
the client — everything is explicitly shaped.

## Matter visibility
Matters are queried `where: { clientId, firmId }` — only the authenticated firm's matters linked to the
client. Each matter links to its Matter Command Centre. (Matter-level per-user authorisation remains a
follow-up; today all firm members may read firm matters.)

## Permissions
Read: any authenticated firm user. Create / update / archive / link: `SOLICITOR`+ (server-enforced;
the UI hides these actions otherwise via `hasMinRole`). No financial data is shown in Client 360 (none
exists yet); when finance lands it will respect `canSeeFinance`.

## Tenant enforcement
Every query includes `firmId` from the verified context. A cross-firm/missing contact id → the builder
returns `null` → the API returns a **safe 404** that never reveals another firm's contact. Contact
mutations match id + firmId; matter-linking verifies both the matter and contact belong to the firm.

## Missing-data treatment
Explicit wording, never zero-as-unknown: "No email recorded", "No telephone number recorded", "No
address recorded", "No linked matters". Data-quality notices are factual only (missing email/phone/
address, unlinked same-named matters, archived-with-active-matters) — no risk score, no consent/AML/
sentiment inference.

## Responsive behaviour
Client cards stack on mobile; the 360 grid collapses to one column with the rail inline. Long names,
emails and addresses wrap/break. Filters and tabs remain operable on mobile. No horizontal overflow at
375–1440px; 200% zoom supported. Confidential free text is never placed in URLs (only opaque ids).

## Accessibility
Breadcrumbs, heading hierarchy, landmark regions, labelled search/filter groups (`role="group"`),
form-field error association, radio-group contact-type selection, accessible card/action links, an
archive **confirmation dialog** (focus-trapped, Escape-to-close via the shared AlertDialog), visible
focus, and reduced-motion-friendly spinners. Not a formal certification.

## Mobile-app relevance
The client APIs are Bearer-authenticated and return lean, explicitly-shaped view models with stable
error codes — directly reusable by a future mobile client (per the mobile-API readiness assessment). No
RSC-internal coupling.

## Deferred features
Consent centre, communications/messaging, relationship graph, loyalty/birthday, AML/KYC, client portal,
duplicate-merge tooling, per-matter authorisation filtering, and financial data on the client.
