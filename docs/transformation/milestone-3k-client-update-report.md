# Milestone 3K — Governed Client Update — Report

Branch: `ai/milestone-3k` (off `ai/milestone-3j`; carries 3A-3K; not merged, not deployed). All capability flags default OFF.

Implements the pack's CLIENT_UPDATE workflow: *AI retrieves approved facts and
drafts a client-friendly update with sources and omissions; a fee earner reviews
tone, privilege, confidentiality and accuracy; there is no automatic external
send in the initial release.*

## Passed

- **Executable, source-linked drafting.** `client_update_draft_v1` is now executable (task CLIENT_UPDATE_DRAFT, MEDIUM risk, senior reviewers, human review). Its output is `{ draft, assumptions, omissions, citations }`: the draft is built only from authorised, source-linked facts, and it surfaces both its assumptions and the facts it deliberately omitted (for privilege/confidentiality). The prompt is instructed not to imply an unsupported outcome and not to send anything.
- **Reuses the governed review loop.** The draft is produced through the full pipeline (policy, budget, citation scope, content safety, audit) as an `AiArtifact` and enters Action Review (3C). A reviewer approves/rejects it and, on approval, saves it via the ordinary service (3E) — a matter note / communication record. There is NO automatic external send.
- **UI.** The Launchpad generator now offers a choice of output — Matter summary, Client update draft or Billing narrative — with an explicit note that a client update is never sent from here and every result requires human review. The result panel renders the draft with its assumptions and deliberate omissions.

## Evidence

- `npm run type-check`: clean.
- Targeted lint on changed files: clean.
- New tests (shared file `client-update-billing.test.ts`): a senior role gets a source-linked, review-required draft that surfaces deliberate omissions; a junior role is POLICY_DENIED (senior reviewers only).
- Included in the full suite run for 3K/3L.

## Deferred (by design)

- Sending approved content through an approved external channel and recording delivery status — deliberately out of the initial release (no automatic external send); the approved draft is saved for a human to send.

## Requires human approval before proceeding

- Enabling execution in an environment (reuses existing AI flags; no schema change).
- Merging the branch.

## Not done (intentionally)

- No external send. No deploy. No merge.

---

**Milestone 3K complete.**
