# Milestone 3Q-R2B — Monitoring Report (s.15)

## Status: NOT_CONFIGURED — no monitoring platform provisioned

No external APM / log-aggregation / alerting platform is provisioned for demo,
production or a (non-existent) staging environment. No synthetic failure could be
raised and observed. This is a HUMAN/PLATFORM action (action register #22, BLOCKED
on staging provisioning).

## In-application signals that already exist (code)

- Health endpoint `/api/health` (no secrets exposed).
- Governed AI telemetry + incidents (`AiUsage`, `AiIncident`); policy denials and
  kill-switch state represented.
- Structured, redacted domain errors; logging restrictions encoded (never log
  documents, credentials, tokens, signed URLs, full prompts, identity evidence,
  licensed full text).

Signals, not an operational monitoring platform.

## To provision (owner: Platform owner)

Monitor web/API/worker/scheduler failures, Redis/PostgreSQL connectivity, queue
depth, dead-letter jobs, storage/scanner failures, AI-run failures, policy denials,
cross-firm denials, research-provider failures, sanctions-data freshness, migration
failures. Raise a safe synthetic failure and confirm the alert fires and contains NO
password/token/signed-URL/storage-key/client-info/document-content/identity-evidence/
raw-prompt/licensed-full-text.

## Determination

Monitoring **NOT_CONFIGURED**. Gate A's "monitoring operational" condition fails.
