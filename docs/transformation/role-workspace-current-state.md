# Role Workspace — Current-State Assessment (Milestone 3M, s.3)

Assessed on branch `feature/enluka-role-workspaces-3m` at the 3A-3L baseline
(`897a4bf`). This records the experience as it exists BEFORE 3M's workspace layer,
so the milestone builds on evidence rather than assumption.

## Method

The existing route tree was inspected under `src/app/(dashboard)`, `src/app/portal`
and `src/app/api`. Navigation is a single flat menu (`nav-config.ts`) filtered by
`visibleNavFor(role)` and rendered by the `new_app_shell`. Every role above CLIENT
sees the same shell with items hidden by `ui-visibility` helpers; there is no
distinct per-persona home.

## Screen inventory and contracts (as-is)

For each screen: intended user, purpose, primary decision/action, data source,
current role restriction, AI capability, human-review state, tenant control, and
notable gaps. Empty/loading/error, responsive and accessibility behaviour is noted
where it materially differs from the app-wide baseline (the shell provides a
skip-link, a labelled mobile drawer and text-based statuses).

| Screen | Intended user | Purpose / primary decision | Data source | Role restriction | AI today | Human review | Gap for 3M |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Landing `/` | Public | Explain the product | Static | Public | None | n/a | Out of scope |
| Sign-in `/login` | All | Authenticate | Auth API | Public | None | n/a | Out of scope |
| Dashboard `/dashboard` | All internal | "What needs attention today?" | dashboard API | All internal share one view | None | n/a | No per-persona home |
| Work Queue `/work` | All internal | "What must I act on next?" | work API | All internal | None | n/a | Not persona-shaped |
| Matters `/matters` | Fee-earners | Matter list -> Command Centre | matters API | `matter.read` (PARALEGAL+; **ADMIN passes too**) | Copilot behind flags | Per artifact | Admin sees matters via hierarchy |
| Matter Command Centre `/matters/[id]` | Fee-earners | "What's happening in this matter?" | matters API | matter access | Copilot, doc intelligence | Yes | Confidential; admin access gap |
| Clients `/clients`, Client 360 | Fee-earners | Authorised client relationship | clients API | `client_360` flag | None | n/a | Fine |
| Documents `/documents` | Fee-earners/paralegal | Document lifecycle | documents API | `document.*` | Doc intelligence | Yes | Fine |
| Enluka AI `/ai` + children | Internal (AI-enabled) | Governed AI (launchpad, copilot, reviews, governance, deadlines, documents, conflicts) | AI APIs | `ai_launchpad` etc. | Full governed pipeline | Yes | No dedicated Review Centre; no admin AI-ops view |
| Control Centre `/admin` + children | ADMIN/COLP | Firm, users, audit, escalation | admin API | ADMIN/COLP | None | n/a | Conflates system + practice + legal admin |
| Finance `/finance` | SOLICITOR+ | WIP, billing | finance API | `canSeeFinance` | Billing narrative | Yes | Fine |
| Insights `/insights` | SENIOR+ | Reporting | insights API | `canSeeInsights` | Firm intelligence flag | n/a | Fine |
| Portal `/portal` + `/portal/matters` | CLIENT | Client's own matters/documents | portal API (`/api/portal/me`) | CLIENT only; contact-scoped | None | n/a | No distinct client structure; no client AI; limited nav |

## Administrator role assessment (required by s.3)

The single `ADMIN` role today combines **all four** concerns:

- **System administration** — Control Centre (firm settings, escalation policies).
- **Practice administration** — firm oversight via the shared dashboard/work queue.
- **Legal work** — passes `matter`/`document` permission checks via `hasMinRole`
  (ADMIN is the top of the hierarchy).
- **Confidential matter access** — consequently can read matter content.

This is the central finding: **administrative authority currently grants
confidential matter access**. 3M addresses it by introducing personas and a
capability model in which the System Administrator holds no matter/legal/finance/
compliance capability (see the security-closure doc for the legacy-route
follow-up).

## Generic / mechanically-generated observations

- One flat menu and one dashboard for every internal role reads as generic; the
  same layout is re-headed rather than shaped to each role's primary question.
- AI review is reachable but scattered (`/ai/reviews`, `/ai/deadlines`,
  `/ai/conflicts`) rather than a single governed Review Centre.
- The client portal is functional but structurally a thin internal view, not a
  distinct client experience.

These are the gaps 3M's role workspaces, Review Centre and governed client portal
are designed to close.
