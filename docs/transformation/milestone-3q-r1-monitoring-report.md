# Milestone 3Q-R1 — Monitoring and Operational Readiness Report (s.15)

## Status: NOT_CONFIGURED — no monitoring platform provisioned

No external APM / log-aggregation / alerting platform is provisioned for demo,
production or a (non-existent) staging environment. No synthetic failure could be
raised and observed. This is a HUMAN/PLATFORM action (action register #21, BLOCKED
on staging provisioning).

## In-application signals that already exist (code)

- Health endpoint `/api/health` (no secrets exposed).
- Governed AI telemetry and incidents (`AiUsage`, `AiIncident`) surfaced in the
  Governance view; policy denials and kill-switch state are represented.
- Structured, redacted domain errors; the constitution's logging restrictions are
  encoded (never log documents, credentials, tokens, signed URLs, full prompts).

These are signals, not an operational monitoring platform.

## To provision (owner: Platform owner)

Monitor: web/worker/scheduler failures, queue depth, dead-letter jobs, DB/Redis
connectivity, storage/scanner failures, AI-run failures, policy denials, cross-firm
denials, research-provider failures, sanctions-data freshness, migration failures.
Raise a safe synthetic failure and confirm the alert fires and contains NO document
text, client details, credentials, provider tokens, signed URLs or full prompts.

## Determination

Monitoring **NOT_CONFIGURED**. Gate A's "monitoring operational" condition fails.
