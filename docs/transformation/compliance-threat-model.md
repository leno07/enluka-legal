# Compliance Threat Model (Milestone 3N, s.12)

Scope: the compliance persona, domain model, sanctions architecture, onboarding
contracts and client projection introduced in 3N. Priorities follow the
Constitution's decision order (confidentiality first).

## Assets

Client confidential/identity data; tenant isolation; sanctions/AML decision
integrity; immutable decision history; provider webhook integrity.

## Threats and mitigations

| # | Threat | Mitigation | Test |
| --- | --- | --- | --- |
| C1 | Stale sanctions data used as current | Snapshot carries retrievedAt/official lastUpdated; `SCREENING_STALE`; staleAfter on screening | sanctions policy tests |
| C2 | Poisoned / tampered dataset | Checksum verification; `validateSnapshot` rejects CHECKSUM_MISMATCH | fixture adapter test |
| C3 | Partial download / parser failure | importStatus PARTIAL/REJECTED; errorCategory PARSE_FAILURE/EMPTY | validation tests |
| C4 | Duplicate source IDs | `DUPLICATE_IDS` rejection; IDs preserved separately, never merged | validation + matching tests |
| C5 | Alias / transliteration manipulation | alias + weak-alias + non-Latin name classes; NFKD normalisation; similarity is a signal only | matching tests |
| C6 | False positive treated as proof | matching/contradictory/MISSING fields shown; no single percentage decision; human decides | matching + view-model tests |
| C7 | False negative from over-merging | never merge by name; each entry a separate candidate; missing != contradictory | matching tests |
| C8 | Cross-firm compliance access | every model firm-scoped; view models/context firm-scoped; solicitor/admin get no compliance context | persona + workspace tests |
| C9 | Unauthorised decision | `evaluateSanctionsDecision` requires capability + reason + human initiation | policy tests |
| C10 | Administrative overreach | System Administrator excluded from compliance entitlement and capabilities | persona tests |
| C11 | Provider webhook forgery | HMAC-SHA256 constant-time verification; reject missing/invalid signatures | onboarding tests |
| C12 | Replayed webhook events | verified event exposes eventId for caller de-duplication | onboarding test |
| C13 | Identity-document leakage | no raw ID documents stored; only references + input snapshots | domain model + projection |
| C14 | Decision tampering | ComplianceDecision append-only (no update path); a change is a new row | domain model design |
| C15 | AI automatic clearance | `canSystemClearOrConfirm` always false; AI/system decisions refused | policy tests |
| C16 | Client sees confidential compliance results | client-safe onboarding projection allow-lists safe fields | onboarding projection test |

## Safe logging (s.11)

Never log complete identity documents, provider credentials, raw webhook secrets or
excessive personal data. Compliance audit uses safe metadata and stable identifiers
through the existing audit service. Webhook signing secrets are injected per-request
and never persisted.

## Residual / deferred

Live sanctions data integrity, live provider incident handling and full ongoing-
monitoring cadence are assessed here but delivered with the live integrations in
3O+ (flags OFF in 3N).
