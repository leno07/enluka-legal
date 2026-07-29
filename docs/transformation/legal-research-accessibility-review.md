# Legal Research — Accessibility Review (Milestone 3Q-R2A, s.18)

WCAG 2.2 AA principles applied (no formal certification claimed). Review of the nine
research pages and shared components.

## Findings

| Area | Result | Detail |
| --- | --- | --- |
| Semantic landmarks | PASS | Pages use `section` with `aria-label`; the research sub-nav is a `nav` with `aria-label="Legal research"`; the app shell provides `main`. |
| Heading order | PASS | `PageHeading` renders the page `h1`; `SectionHeading` renders `h2`; authority/provider titles are `h3`. |
| Visible focus | PASS | Interactive controls use `focus-visible:outline-2 outline-offset-2 outline-brand`. |
| Labelled filters/inputs | PASS | Search, jurisdiction select, matter-id and request inputs have associated `<label htmlFor>`. |
| Status independent of colour | PASS | `StatusBadge` conveys status as TEXT plus a shape marker; the SOURCE badge labels fixture data as "Fixture data", never colour-only or "Live". |
| Accessible lists/tables | PASS | Results and lists use `ul`/`li`; provider capabilities use a `dl`. |
| Meaningful source links | PASS | Authority links read "Open {title} at source" (not "click here"); external links carry `rel="noreferrer noopener"`. |
| Alerts / notices | PASS | `InlineAlert` uses `role="alert"` (danger/warning) or `role="status"`; the not-exhaustive notice uses `role="note"`. |
| Keyboard operability | PASS (unit) | All actions are native `button`/`a`/`input`; save/approve are buttons. Full keyboard traversal across a populated page is a staging browser check. |
| Long citations wrap | PASS | Text uses `truncate`/wrapping utilities; no fixed-width overflow. |
| Feature-disabled / permission-denied | PASS | Explicit `EmptyState` messages, never a blank screen. |
| Mobile | PASS (build) | Layouts use responsive flex/grid; the sub-nav scrolls horizontally within its own container (no page overflow). |

## Verified by

- Component tests (jsdom): badges render as text; authority card exposes a
  role="link" with a meaningful name and no relevance percentage; states render
  explicit messages; the not-exhaustive notice is a `role="note"`.
- Playwright (flag-ON): the login form exposes labelled fields; research routes
  redirect accessibly to the sign-in screen.

## Deferred to staging

Screen-reader walkthroughs and the full device matrix (375/390/768/1024/1440px,
200% zoom, reduced motion, keyboard-only) over POPULATED pages require a seeded
staging deployment. The pages are built to satisfy these; execution is a
platform-owner step.

No formal WCAG certification is claimed.
