# Private Matter AI — UI/UX Specification

## Principles

- The Launchpad is a governed entry point, not an open chatbot. It offers suggested, permitted tasks for the current surface.
- Every AI output is labelled, source-linked and marked as requiring human verification.
- No fabricated metrics, no decorative AI gradients, no placeholder data.

## Enluka AI Launchpad (`/ai`, flag `ai_launchpad`)

States: disabled (kill switch), not-enabled (flag off), loading, ready, error.

Shows:

- A plain-language privacy/verification note.
- Provider availability (configured / safe preview).
- Suggested tasks with their risk level and whether they are available now or registered for later; whether human review is required.
- A matter picker + "Generate summary" for the executable `matter_summary_v1`.
- The result panel with: an "AI-generated" label, review state, risk, the summary and key points, a Sources list, and a provenance line (prompt key + version, model key, provider, timestamp, "Verify before use").
- A link to the AI Governance Centre and a pending-review count.

## AI Governance Centre (`/ai/governance`, flag `private_matter_ai`, supervisory roles)

Read-only. Shows: kill-switch state, provider availability, capability flag states, approved models, prompt registry (key/version/executable), usage totals, artifacts by review state, runs by status, and recent sanitised incidents. Exposes no secrets, no confidential prompts, no client content.

## Provenance beside every AI fact

Each artifact must display: AI-generated label, prompt version, model/provider display name, time, review state, evidence availability, and any assumptions/limitations.

## Accessibility and responsiveness

- Keyboard and screen-reader support; `aria-hidden` on decorative icons; live region on the result panel.
- Responsive at 375/390/768/1024/1440; usable at 200% zoom.
- Explicit empty, loading, denied and error wording — never a blank screen.

## Emergency state

When the kill switch is engaged, the Launchpad shows an explicit disabled banner and offers no actions.
