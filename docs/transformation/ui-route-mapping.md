# UI Route Mapping (Milestone 2A)

Maps each current route to its new navigation section, role restrictions, target layout, and whether
it changed in 2A. "Changed in 2A" = visual/shell change gated by `new_app_shell` unless noted.

| Current route | Page | Nav section | Role restriction (server-enforced) | Target layout | Changed in 2A? | Future milestone | Mobile priority | Known UX issue |
|---|---|---|---|---|---|---|---|---|
| `/` | Landing (was redirect) | — (public) | none | Landing / hero | **Yes** (flag ON → landing; OFF → redirect) | — | High | — |
| `/login` | Sign-in | — (public) | none | Editorial sign-in | **Yes** (flag ON → new sign-in) | — | High | Register link only; no forgot-password route yet |
| `/register` | Register firm | — (public) | none | (unchanged) | No | 2B polish | High | Not restyled in 2A |
| `/dashboard` | Home | Home | authenticated | Editorial “Today” | **Yes** (flag ON → `DashboardHome`) | 2B (real work queue) | High | Qualitative rows are demo fixtures |
| `/matters` | Matters list | Matters | read: paralegal+ | List → command centre | Shell only | 2B (Matter Command Centre) | High | Not restyled beyond shell |
| `/matters/[id]` | Matter detail | Matters | firm-scoped | Command centre + Matter Pulse | Shell only | 2B | High | Matter Pulse not yet embedded here |
| `/matters/[id]/documents` | Documents | Documents | firm-scoped | Document workspace | Shell only | 2B/2C | Medium | — |
| `/matters/[id]/directions` | Directions | Matters | firm-scoped | Deadline studio | Shell only | 2C | Medium | — |
| `/matters/[id]/bundles` | Bundles | Documents | solicitor+ | Bundle workspace | Shell only | 2C | Medium | Async status surfaced in 1C |
| `/calendar` | Calendar | Home/Work | firm-scoped | Calendar | Shell only | 2B | Medium | — |
| `/key-dates` | Key dates | Home/Work | firm-scoped | Deadlines board | Shell only | 2B | High | — |
| `/notifications` | Notifications | Home | user-scoped | Inbox | Shell only | 2B | High | — |
| `/admin/firm` | Firm settings | Control Centre | partner+/admin | Control Centre | Shell only (nav gated) | 2C | Low (web-first) | — |
| `/admin/audit-log` | Audit log | Control Centre | COLP/ADMIN | Control Centre | Shell only (nav gated) | 2C | Low | — |
| `/admin/escalation-policies` | Escalation policies | Control Centre | admin | Control Centre | Shell only | 2C | Low | — |
| `/work`, `/clients`, `/documents`, `/finance`, `/relationships`, `/insights` | — | respective | role-gated in nav | new sections | **Planned** (disabled “Soon” in nav) | 2B–3 | Mixed | Routes not built; nav shows non-linked |

Notes:
- Nav visibility is a UI aid only; every API route still enforces auth, RBAC and tenant scoping.
- "Shell only" means the page renders inside the new shell when `new_app_shell` is ON but its own
  body is unchanged in 2A (restyle deferred to 2B/2C).
