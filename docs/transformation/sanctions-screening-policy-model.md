# Sanctions Screening Policy Model (Milestone 3N, s.6)

The statuses and decision rules for sanctions screening. The central invariant:
the system and the AI never clear or confirm a match.

## Statuses

```
NOT_SCREENED -> SCREENING_PENDING -> (system) NO_POTENTIAL_MATCH | POTENTIAL_MATCH
                                      SCREENING_ERROR | SCREENING_STALE
POTENTIAL_MATCH -> (human) FURTHER_INFORMATION_REQUIRED | ESCALATED
                            CLEARED_BY_AUTHORISED_REVIEWER | CONFIRMED_MATCH
```

`deriveSystemScreeningStatus` maps a system run to at most `POTENTIAL_MATCH`. The
human-only statuses (`CLEARED_BY_AUTHORISED_REVIEWER`, `CONFIRMED_MATCH`) can be
reached only through a recorded human decision. `canSystemClearOrConfirm()` always
returns false and is tested, so the invariant cannot be quietly changed.

## Decision gate

`evaluateSanctionsDecision` fails closed unless ALL hold:

- the action is human-initiated (an AI/system-initiated decision is refused);
- the reviewer holds `compliance.recordDecisions` (escalation additionally needs
  `compliance.escalateMlro`);
- a decision reason is supplied;
- the outcome is a recognised decision.

## Evidence, not a percentage

A candidate is never presented as a single unexplained percentage. Each candidate
shows its matching fields, contradictory fields and missing fields, plus a
name-similarity value explicitly labelled a SIGNAL. The reviewer decides on the
evidence; the decision, reason, policy version, matching-rules version and
source-snapshot reference are recorded immutably.

## AI boundary

AI may explain WHY a candidate surfaced (which fields align or conflict). It may
never clear, confirm, or record a decision. This mirrors the platform-wide rule
that the model proposes and a human decides.
