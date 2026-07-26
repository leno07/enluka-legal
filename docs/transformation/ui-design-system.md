# Enluka LexSuite — UI Design System (Milestone 2A)

## Visual direction
**Editorial precision meets modern legal operations.** Warm paper backgrounds, near-black ink, a
restrained teal brand, a brass accent used sparingly, serif headings over a neutral sans interface.
Calm hierarchy, hand-tuned spacing, explicit status language. Not a generic blue SaaS dashboard.

## Colour tokens (`src/app/globals.css`, source of truth)
| Token | Value | Use |
|---|---|---|
| `--ink-950` | `#0a1720` | Primary ink / nav background |
| `--ink-800` | `#20313d` | Secondary ink |
| `--paper` | `#fbfaf7` | Page background |
| `--surface` | `#ffffff` | Cards / elevated surfaces |
| `--line` | `#dce2e5` | Borders / dividers |
| `--brand-700` / `--brand-500` | `#006b68` / `#0b8d86` | Teal brand (primary) |
| `--accent-500` | `#c38b2d` | Brass accent (selective) |
| `--danger-600` | `#b4232c` | Errors / destructive |
| `--success-600` | `#197a52` | Success |
| `--warning-600` | `#a86a12` | Warnings |
| `--muted-ink` | `#55646d` | Muted/secondary text |
| Semantic | `--nav-bg`, `--elevated`, `--disabled`, `--focus-ring` | Navigation, surfaces, states |

Tailwind utilities are generated from `@theme` aliases (`bg-paper`, `text-ink`, `text-muted-ink`,
`text-brand`, `border-line`, `bg-brass`, `text-danger`, …) so brand colours are never hard-coded
repeatedly. The existing shadcn oklch tokens are untouched, so the flag-OFF UI is unchanged.

## Typography
- Headings: **Source Serif 4** (`--font-serif`, `font-serif` utility), tight tracking, self-hosted via
  `next/font` with a Georgia/serif fallback — no remote font dependency at runtime or in tests.
- Interface text: **Inter** (existing). Monospace: Geist Mono (existing).

## Spacing, radius, shadow
- Page padding: `--space-page` = `clamp(20px, 3vw, 48px)`.
- Radius: `--radius-card` (18px) for cards, `--radius-control` (10px) for controls.
- Shadow: `--shadow-soft` — one soft elevation only. Avoid gradients (except subtle environmental
  depth) and avoid oversized rounded cards everywhere.

## Button variants (reuse existing shadcn `Button`)
`default` (brand), `secondary`, `outline`, `ghost`, `destructive` (explicit for dangerous actions),
`link`. Sizes `sm`/`default`/`lg`/`icon`. Loading uses `disabled` + `aria-busy` and a text change
(“Signing in…”) — never a spinner alone.

## Form-field behaviour
- Every field has a real `<Label htmlFor>`; placeholders are never the only label.
- Errors are linked via `aria-describedby` + `aria-invalid` and rendered in `text-danger`.
- `PasswordInput` provides an accessible show/hide toggle (`aria-pressed`, accessible name).
- `autocomplete` is preserved (`username`, `current-password`).

## Status language (never colour alone)
`StatusBadge` and `InlineAlert` always carry **text** (and a shape/icon), e.g. “Awaiting approval”,
“Deadline unconfirmed”, “Client response overdue”, “Bundle generation failed”, “Conflict review
required”, “Restricted”, “None confirmed”. Assertive alerts use `role="alert"`; informational use
`role="status"`.

## Navigation behaviour
Intent-based rail: Home · Work Queue · Matters · Clients · Documents · Time & Money · Relationships ·
Insights · Control Centre. Role-aware via the pure `visibleNavFor(role)` (Time & Money → solicitor+;
Insights/Relationships → senior+; Control Centre → COLP/ADMIN). Planned routes render as disabled
“Soon” items (no broken links). Active route uses `aria-current="page"`. No business logic in the
visual nav component.

## Responsive rules
Breakpoints exercised: 375 / 390 / 768 / 1024 / 1440. Desktop uses a persistent 15rem rail (`lg`+);
below `lg` the rail collapses to a top bar + accessible drawer (no permanent 260px sidebar on narrow
screens). No horizontal page overflow at mobile widths. Content-specific layouts (not equal KPI grids).

## Accessibility rules (WCAG 2.2 AA principles)
Skip-to-content link; `<main>` landmark; heading hierarchy; labelled fields with error association;
buttons/links with accessible names; visible focus (`focus-visible:outline` on brand ring); drawer
uses the accessible Sheet (focus trap + Escape); `motion-reduce:animate-none` on spinners; status
conveyed by text, not colour. Not a formal certification.

## Content-writing rules
Real legal terminology, realistic sample references (e.g. “MAT-2026-0142”), no Lorem ipsum, no
fabricated production client data. Careful compliance wording: “UK GDPR-minded”, “designed to support
auditable legal operations”, “role-based access and tenant controls”, “specialist review required for
legal accounting and compliance”. Never claim SRA-approved / fully compliant / certified / guaranteed
secure / AI error-free.

## Patterns to avoid
Generic blue SaaS styling · excessive gradients · equal-sized KPI cards on every page · neon colours ·
glassmorphism · oversized rounded cards everywhere · decorative charts without purpose · Lorem ipsum ·
colour-only status · dense mobile navigation · repetitive AI-looking card grids · gratuitous
animation · copying any competitor screen or trade dress.
