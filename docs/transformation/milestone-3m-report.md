# Milestone 3M — Report: Role-Based AI Workspaces, Security Closure and Human-Crafted UX

Branch: `feature/enluka-role-workspaces-3m` (from `master@897a4bf`, the deployed
3A-3L implementation). Not merged, not deployed. Provider stays fake; live
production AI not enabled. Report date: 2026-07-29.

This report distinguishes: **completed**, **tested**, **configured but not
executed**, **blocked**, **deferred**, and **requiring human approval**.

## Commits on this branch

| Hash | Summary |
| --- | --- |
| `4f30b0d` | feat: add role-based LexSuite workspace architecture (personas, capabilities, context, navigation, view-model contract, 10 flags) |
| `bdbd320` | feat: add Review Centre policy, paralegal guard and client-AI safety projection |
| `352ab87` | feat: add shared governed AI experience components |
| `d042240` | feat: add role-specific workspace view models |
| `858909f` | feat: wire role-aware workspace navigation into the app shell |
| (docs) | docs: Milestone 3M transformation documentation (this set) |

## Completed and tested

- **Workspace persona model** — `workspace-capabilities`, `workspace-persona-resolver`,
  `workspace-context`, `workspace-navigation`, `workspace-view-model`. Personas
  derived only from trusted role. **System Administrator holds no confidential,
  legal, finance, legal-hold, compliance or high-risk-AI capability** — locked by
  tests.
- **Feature flags** — 10 new default-OFF flags with multi-parent gating; workspace
  flags require `new_app_shell`, AI features require `private_matter_ai`, client AI
  requires both `client_portal_v2` and `private_matter_ai`. Dependency tests.
- **AI Review Centre policy** — risk-based approval gate; high-risk needs the
  high-risk capability + reason + evidence review; bulk approval prohibited for
  high-risk; administrators can approve nothing. Tested.
- **Paralegal prohibited-action guard** — closed list; refuses + escalates. Tested.
- **Client-AI safety** — restricted `client-projection` (leak-proof by allow-list)
  and `client-assistant-policy` (permitted/prohibited intents, mandatory
  disclosures, fail-closed escalation). Tested (leakage, disclosures, fail-closed).
- **Role view models** — system-admin (aggregate, matter-restricted), practice-admin,
  solicitor, paralegal, client (projection-only). Capability-gated sections with
  explicit availability. Tested.
- **Shared AI experience components** — 12 components + shared metadata rendering the
  full mandatory governance set as text. Tested.
- **Role-aware navigation** — grouped persona navigation behind `role_workspaces_v2`;
  reserved Compliance group for compliance-ready non-admins; flag OFF preserves the
  existing flat nav exactly. Tested (existing 5 + new 3 shell tests).

Test result: **614 tests across 90 files pass** (baseline was 542/82; 3M adds 72
tests). Type-check clean. New/changed files lint clean (0 errors, 0 warnings).
Production build succeeds. Prisma valid (3M adds no schema change).

## Configured but not (fully) executed

- **Workspace UI pages/routes per persona** — the view-model and navigation layers
  are complete and tested; full Next.js *pages* wiring each persona home and the
  Review Centre to live data (with the shared components) is scaffolded via the
  components and view models but not delivered as finished routes in this milestone.
  Deferred to a 3M follow-up part; nothing is enabled (flags default OFF).
- **AI Operations / System Admin live data sources** — the view models take injected
  data-source interfaces; the concrete Prisma-backed providers are specified but not
  all implemented here. No route depends on them yet.
- **Client portal new routes** (Messages, Actions, Appointments, Payments, Help) —
  present in navigation as reserved; delivery is a later part.

## Deferred (by design / stop condition)

- Enabling the live AI provider in production (stays fake).
- Sanctions ingestion/matching, AML/PEP/InfoTrack/Source-of-Funds/legal-research
  integrations, real identity evidence — belong to 3N-3P.
- Full Compliance Workspace — only persona readiness + reserved navigation in 3M.
- Live prompt-injection assurance suite — runs against the live provider (disabled).
- `test:coverage` and `test:e2e` were **not executed** as separate gates this
  session (Playwright needs a running app + browsers; coverage not separately run).
  Unit/integration/component suites all pass. Recommended before any deployment.
- Tightening the **legacy** permission matrix so a pure platform administrator no
  longer passes `matter.read` via `hasMinRole` — a behaviour change to existing
  routes; separately-approved follow-up (security-closure s.8).

## Requiring human approval / action

- Rotate the shared secrets from prior sessions (demo/prod Neon passwords, Vercel
  token, demo admin password) — see security-closure s.1.
- Decide whether to push `master` (and later this branch, after review) to the
  GitHub remote — security-closure s.2.
- Approve any merge, deployment, production migration, production flag enablement —
  none performed in 3M.

## Security controls summary

Trusted TenantContext; server-side RBAC; matter-level access unchanged; client-safe
projection; AI policy + prompt registry + model allow-list + budgets/timeouts;
citation authorisation; human review; audit; kill switch; incident creation;
telemetry redaction. Retrieved content treated as untrusted data. Personas never
trusted from the browser. Full analysis: `role-workspace-threat-model.md`.

## Live-model status

Fake provider everywhere. `resolveProviderMode` returns live only with
`AI_PROVIDER_MODE=live` AND `ANTHROPIC_API_KEY`; neither is set. Not enabled in 3M.

## Responsive and accessibility

Components use relative units, text-based statuses, labelled regions, the accessible
Sheet primitive (focus trap, Escape-to-close) for the evidence drawer, keyboard-
reachable controls and visible focus. No formal certification is claimed. Full
device-matrix and screen-reader passes across finished pages are part of the UI
follow-up.

## Recommendation for 3N

Proceed to the **Compliance Workspace and provider architecture**: build the full
COMPLIANCE_OFFICER workspace on the readiness seat prepared here; implement the
concrete data-source providers and finished persona pages; then, as a separate
authorised milestone, enable the live provider behind a red-team pass and external
monitoring, and tighten the legacy admin matter-access at the route layer.

---

Milestone 3M complete. Stopping for approval before the Compliance Workspace and
provider architecture.
