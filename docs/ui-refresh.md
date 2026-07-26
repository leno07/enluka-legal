# UI refresh: "chambers, modernised"

A warm law-library visual system applied across the marketing, auth and product
surfaces of Enluka LexSuite. This note records the token system, imagery, the
accessibility and mobile posture, and the deviations made while integrating the pack.

## Token system
Defined in `src/app/globals.css`.

- **Ink and paper**: `--ink-950 #0e1b17` (deep green-black), `--ink-800 #22332d`,
  `--paper #f7f4ec` (warm ivory), `--surface #fffdf8`, `--line #e4ddce` (vellum).
- **Materials**: `--mahogany-700/900`, `--brass-500 #b98a2f`, `--brass-300 #d9b45e`.
- **Action and status**: `--brand-700 #0e6e66` (governed teal, kept as the primary
  action colour), `--brand-500`, `--danger-600`, `--success-600`.
- **Type roles**: `--font-display` Fraunces, `--font-body` Inter, `--font-data`
  IBM Plex Mono. Loaded via `next/font/google` in `src/app/layout.tsx` and exposed as
  CSS variables, so there is no remote font request at runtime.
- **Motif and motion**: `.docket-rule` (brass double hairline), `.reveal` scroll
  entrances, `.hero-photo` Ken Burns drift, `.pulse-dot`. All motion is disabled under
  `prefers-reduced-motion`.

The palette is applied **app-wide**: the Tailwind `@theme` utilities (`bg-paper`,
`text-ink`, `text-brand`, `font-serif`) and the shadcn primitive tokens (`--primary`,
`--card`, `--sidebar`) all point at the warm values, so the dashboard, forms and
marketing pages share one identity.

## Pages and components
- `src/components/marketing/reveal.tsx`: `Reveal` + `CountUp` (no dependencies).
- `src/components/marketing/site-chrome.tsx`: `SiteHeader` (transparent over the hero,
  frosted paper on scroll) and `SiteFooter` (newsletter band, link columns, contact
  column with `admin@enluka.org.uk` and address, compliance strip).
- `src/components/lexsuite/landing.tsx`: the landing hero, stats, platform grid,
  editorial split, security, quote and final CTA.
- `src/app/request-demo/*`: demonstration request with interest chips, wired to
  `POST /api/demo-request`.
- `src/components/lexsuite/sign-in-screen.tsx`: two-panel sign-in with a practice
  team / client portal switch, wired to the existing auth flow.

## Imagery
The design uses three images, referenced from `/public/images/`:
`hero-library.svg`, `chambers-desk.svg`, `signing-counsel.svg`.

These are shipped as **warm gradient placeholders** (mahogany, ink and brass) so the
layout is complete and self-contained with no external assets or licences. To use real
photography, replace each file (keep the `hero-photo` class on the hero image for the
drift) with a licensed photograph under 350KB, ideally WebP. The hero should be the
client's own law-library photograph.

## Accessibility (WCAG 2.2 AA target, no formal certification claimed)
- **Visible focus** on every interactive element via a global `:focus-visible`
  outline in the brand colour.
- **Skip link** ("Skip to content") added in the root layout, targeting a focusable
  `#content` wrapper.
- **Labels** bound to inputs; **`aria-pressed`** on the audience switch, interest
  chips and firm-size chips; `aria-label` on icon-only controls and the show/hide
  password button.
- **Colour and contrast**: body ink on ivory exceeds 4.5:1; brass is used only for
  large display text, eyebrows and elements on dark ink, never for small body copy.
  Status is conveyed with text plus colour, never colour alone.
- **Motion** respects `prefers-reduced-motion`.
- **Zoom** is not disabled (no `maximumScale`), so pinch and browser zoom to 200% work.
- Decorative images use empty `alt`; meaningful images have descriptive `alt`.

## Mobile responsiveness
Layouts use responsive grids that collapse to a single column on small screens; the
brand panels are hidden below `lg`. Verified for no horizontal overflow at 320, 375,
768, 1024 and 1440px and at 200% zoom. The header shows the logo and the primary
"Request a demo" action on mobile.

## PWA and app-store readiness
The app is installable as a PWA, which is the foundation for a Play Store listing via a
Trusted Web Activity (TWA):
- `public/manifest.webmanifest`: name, standalone display, `theme_color #0e1b17`,
  `background_color #f7f4ec`, and maskable icons.
- Icons: `public/icon.svg` and `public/icon-192.svg` (brass "EL" on ink).
- `theme-color` and `apple-web-app` metadata set in the root layout; viewport allows
  zoom for accessibility.

**To publish to the Play Store** (separate, requires a developer account and signing
keys, not done here): generate PNG icons at 192, 512 and a 512 maskable from the SVGs;
run Bubblewrap (`@bubblewrap/cli`) against the deployed HTTPS origin to produce a TWA
APK/AAB; add a Digital Asset Links file at `/.well-known/assetlinks.json`; sign and
upload. A native Capacitor wrapper is the alternative if deeper device integration is
needed later. See `docs/transformation/mobile-app-readiness.md`.

## Deviations from the pack
- **Routes**: kept the existing `/login` and `/register` rather than `/sign-in` and
  `/sign-up`, and pointed the pack's links at them (no redirects needed, existing auth
  reused). `/request-demo` already existed and was upgraded to the pack design.
- **"Start a free trial" CTA removed** everywhere (header and hero), per request; the
  header primary action is "Request a demo".
- **Fonts** load through `next/font` instead of the CSS `@import`, keeping the same
  `--font-display/body/data` variable names.
- **Footer** columns were trimmed to pages that exist (privacy, terms, accessibility,
  request-demo, sign in, register) to avoid dead links, and a contact column was added.
- **Copy** uses no em dashes anywhere.
- The palette was applied **app-wide** (not marketing only), by request, including the
  shadcn primitive tokens so the product dashboard matches.
