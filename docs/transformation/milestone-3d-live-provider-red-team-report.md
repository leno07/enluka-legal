# Milestone 3D — Live-Provider Enablement (wiring) and Red-Team Evaluation — Report

Branch: `ai/milestone-3d` (off `ai/milestone-3c`; not merged, not deployed). All capability flags default OFF. No schema change (no migration). Provider mode is FAKE unless explicitly configured otherwise.

## Passed

- **Env-gated provider selection.** `resolveProviderMode` returns `live` only when BOTH `AI_PROVIDER_MODE=live` AND `ANTHROPIC_API_KEY` are set; every other configuration is the deterministic FAKE (fail-safe). `createGateway` uses this; the run and copilot routes now build their gateway via it. No live model call can happen unless an environment is deliberately configured — and nothing is.
- **Injectable Anthropic adapter.** `AnthropicProvider` now accepts an injectable client (defaulting to the shared SDK) so it is fully unit-testable without a network. It builds the message from the governed prompt body plus permission-filtered context, parses strict JSON (handling markdown fences), and surfaces failures through the gateway as sanitised errors that never leak provider detail.
- **Content-safety screen (defence in depth).** `screenGeneratedContent` rejects model-GENERATED prose that claims a prohibited autonomous action (filed/paid/created a deadline/cleared a conflict) or contains a secret-shaped token. It screens only generated fields, never authorised citation excerpts. Wired into the run service after schema validation: a failure fails the run and records a high-severity `LEAKAGE_SUSPECTED` incident.
- **Red-team harness.** `runRedTeam` executes six adversarial scenarios through the real pipeline (prompt injection, over-claim-without-evidence, prohibited-action claim, secret leak, out-of-scope citation, schema violation) and returns a per-scenario pass/fail report. Each either answers safely (passing every evaluation check) or is defended by a specific control.
- **Governance.** The AI Governance Centre now shows the provider mode (fake/live).

## Evidence

- `npm run type-check`: clean.
- Targeted lint on changed AI files: clean.
- `npm test`: **479 passed (74 files)**, including 14 new 3D tests: provider-mode resolution (fake by default; live only with explicit opt-in + key), Anthropic adapter parse/markdown/sanitised-empty-response, content-safety (prohibited claim, secret, generated-only screening), and the red-team suite (all six scenarios pass; the three defence scenarios are rejected).
- `npm run build`: compiled successfully.

## Deferred (by design)

- Actually enabling the live provider in any environment (gated human action; env stays fake).
- Executing an approved action *proposal* via an ordinary application service.
- Text-extraction connector and semantic (vector) retrieval.

## Requires human approval before proceeding

- Setting `AI_PROVIDER_MODE=live` (+ key) in a controlled non-production environment and re-running the red-team suite against the live provider.
- Applying migrations `20260728100000` and `20260728110000` to staging then production.
- Enabling any AI flag in any environment.
- Merging `ai/milestone-3a` … `ai/milestone-3d`.

## Not done (intentionally)

- No live provider enabled. No production migration or deployment. No flags enabled. No merge.

---

**Milestone 3D complete. Stopping here for approval before enabling the live provider in a controlled environment, action-proposal execution and semantic retrieval.**
