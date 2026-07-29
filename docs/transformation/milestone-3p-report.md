# Milestone 3P — Report: Legal Research and Authority Intelligence

Branch: `feature/enluka-legal-research-3p` (from the verified 3O head `abdaa0d`).
Not merged, not deployed. Fixtures + blocked commercials, all behind default-OFF
flags. No scraping; no commercial provider connected; no claim of exhaustiveness;
no unreviewed client-facing advice. Report date: 2026-07-31.

Distinguishes: **implemented**, **tested**, **fixture-backed**, **live-provider
blocked**, **configured but not executed**, **requiring licence approval**,
**requiring human review**, **deferred**.

## Commits on this branch

| Hash | Summary |
| --- | --- |
| `b67aeaa` | feat: add governed legal research feature flags and current-state assessment |
| `87be56d` | feat: add provider-neutral authority search architecture |
| `eddbb3b` | feat: add governed legal research domain and offline migration |
| `2fa0ea6` | feat: add source-linked legal research workspace and matter integration |
| (docs) | docs: Milestone 3P authority intelligence (this set) |

## Implemented and tested

- **Feature flags** — 8 new default-OFF flags; `legal_research_workspace` is the
  parent; children require it; `ai_research_memos` also requires `private_matter_ai`;
  commercial-provider flags are server-only. A flag never creates an entitlement.
- **Provider-neutral architecture** — `LegalResearchProvider` contract with declared
  capabilities; entitlement (workspace capability + firm/user provider entitlement);
  copyright/quotation policy; citation validation; per-provider orchestration
  (no merging, outage-tolerant, never exhaustive, fails closed for non-research
  personas); research-request state machine; AI memo governance.
- **Domain model** — 11 additive firm-scoped models + 3 enums; migration
  `20260731120000_add_legal_research` generated offline (11 CREATE TABLE + 3 CREATE
  TYPE, zero destructive), with a SQL safety test. NOT applied to any database.
- **Workspace** — Research Home view model (capability-gated; System Administrators
  fully restricted); matter-integration gates; security (data minimisation, telemetry
  redaction, untrusted-evidence wrapping); a Legal Research nav entry.
- **Citation validation** — format vs treatment, invented rejection, inaccessible
  refusal, no "good law" without licensed verification, jurisdiction mismatch,
  conflicting duplicates.
- **AI memo governance** — structural no-invention (citations must be in the selected
  set), language scan (exhaustiveness / unsupported good-law / final client advice),
  gated approval (senior reviewer + supported citations + clean scan + reason).

Test result: **739 tests across 103 files pass** (3O baseline 696/99; 3P adds 43).
Type-check clean. New/changed files lint clean (0 errors, 0 warnings). Production
build succeeds. Prisma valid.

## Fixture-backed

- **Find Case Law** — deterministic fixture provider with fictional authorities; no
  fetch, no scrape.
- **BAILII** — controlled link-out (fixtures for tests); no search/index/scrape.

## Live-provider blocked (requiring licence approval)

- **Find Case Law live route** — requires confirmed official terms + any
  computational-analysis licence; `find_case_law_integration` OFF.
- **Lexis+ UK** — contract + unavailable-state adapter only; every commercial/technical
  prerequisite absent; `lexis_uk_integration` OFF. Ordinary access ≠ API rights.
- **Westlaw UK** — contract + unavailable/deep-link adapter only; approved terms
  absent; `westlaw_uk_integration` OFF.

## Configured but not executed

- **Finished research UI pages/routes** — the workspace view-model, orchestration,
  citation, memo and provider layers are complete and tested; finished Next.js pages
  (Search Authorities, Saved Research, Research Memos, Citation Review, etc.) are
  specified and deferred (as in 3M-3O). Nothing is enabled (flags OFF).
- **Concrete Prisma persistence** — the services take domain objects / injected data;
  wiring to the new tables is follow-up work.
- **AI memo generation against the live model** — memo governance is implemented and
  tested; live generation is deferred to 3Q behind its own controls.

## Requiring human review

Every research memo is `REVIEW_REQUIRED` until a senior reviewer (`ai.reviewHighRisk`)
approves it with a reason; citation treatment beyond provider evidence requires
qualified human review; the licensing register statuses require the responsible
licence owner to advance them.

## Deferred / stop condition

Enabling any commercial provider; scraping; claiming exhaustiveness; unreviewed
client-facing advice; production deployment; live production AI; applying the
migration. `test:coverage` and `test:e2e` were not executed this session (Playwright
needs a running app; coverage not separately run).

## Security result

Trusted TenantContext + matter access (unchanged); System Administrators excluded
from research; provider entitlement gates; data minimisation (no confidential matter
data to providers); external content treated as untrusted data; telemetry redaction;
human review; audit model. Prompt-injection test proves injected content cannot
fabricate a citation or auto-approve a memo.

## Requiring human approval / action

- Confirm official Find Case Law terms; secure Lexis+/Westlaw commercial + technical
  prerequisites; assign the responsible licence owner and advance the register.
- Approve any merge, deployment, migration application, or flag enablement — none
  performed in 3P.
- Outstanding from earlier milestones: rotate shared secrets; push branches to GitHub.

## Recommendation for Milestone 3Q

Proceed to **live-AI assurance and controlled production rollout**: run the live model
against the governed pipelines (AI memos, matter copilot, compliance explanations)
under a red-team pass; wire the finished research/compliance UI pages and concrete
Prisma persistence; secure the commercial research licences and enable providers in
staging behind their flags + entitlements; and apply the accumulated 3J-3P migrations
through the controlled release process before any production enablement.

---

Milestone 3P complete. Stopping for approval before live-AI assurance and controlled production rollout.
