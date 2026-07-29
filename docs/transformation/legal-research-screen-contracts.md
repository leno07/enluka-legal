# Legal Research — Screen Contracts (Milestone 3Q-R2A)

Each research screen, its primary question, data source, states and controls. All
pages are gated by the `legal_research_workspace` flag and the research capability
(`matter.confidentialContent`, which excludes System Administrators), mirrored
server-side by the API routes and the edge middleware.

## Shared

- **User**: authorised legal professional (Solicitor / Paralegal / Practice Admin).
- **Layout**: flag + capability gate → feature-disabled / permission-denied states;
  content-specific sub-nav; PageHeading with the standing "not exhaustive / requires
  verification and human review" description.
- **States (every page)**: loading, empty, populated, provider outage (partial/full),
  entitlement missing, permission denied, feature disabled, validation error,
  unexpected error, mobile. Fixture/demonstration/unavailable/live/restricted are
  always explicitly labelled; fixtures are NEVER shown as live.

## Research Home (`/research`)

- **Question**: what research needs my attention? → memos awaiting review, open
  requests, saved authorities, restricted providers.
- **Source**: `/api/research/{memos,requests,providers,saved}`.
- **Controls**: drill into each area.

## Search Authorities (`/research/search`)

- **Question**: which authorities support/contradict my proposition, from sources I
  am entitled to use? **Source**: `POST /api/research/search` (fixture-backed).
- **Result fields**: title, citation, court, jurisdiction, date, provider, source
  label, full-text state, treatment state, saved state. Results kept SEPARATE per
  provider; not-exhaustive notice always shown; NO relevance/confidence %.

## Saved Research (`/research/saved`)

- **Question**: what have I saved to my matters? **Source**: `GET /api/research/saved`.
- Provider provenance preserved; no unlicensed full text.

## Research Memos (`/research/memos`)

- **Question**: which memos need review? **Source**: `GET /api/research/memos`.
- Shows AI-generated + review state; approval needs the senior-review capability.

## Authorities by Matter (`/research/matters`)

- **Question**: what research supports this matter? **Source**:
  `GET /api/research/matters/[matterId]/authorities` (matter access enforced;
  non-disclosing 404 for a matter outside the firm).

## Current Awareness (`/research/current-awareness`)

- **Question**: what changed recently? Shell + safe states only. No live provider
  connected; configured sources + monitoring topics shown as FIXTURE; nothing scraped.

## Provider Access (`/research/providers`)

- **Question**: which sources am I entitled to use? **Source**:
  `GET /api/research/providers`. Statuses AVAILABLE / LIMITED / ENTITLEMENT_REQUIRED
  / CONFIGURATION_REQUIRED / UNAVAILABLE / DISABLED; a flag never creates entitlement.

## Research Requests (`/research/requests`)

- **Question**: what research is requested/assigned/due? **Source**:
  `GET/POST /api/research/requests`. The ten-state workflow; transitions enforced
  server-side.

## Citation Review (`/research/citations`)

- **Question**: has an authority been verified / received negative treatment?
  **Source**: `GET /api/research/citations`. Format validity distinct from treatment;
  no "good law" without an authorised provider or qualified human review.
