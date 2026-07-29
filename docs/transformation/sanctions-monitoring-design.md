# Sanctions Monitoring Design (Milestone 3O, s.6)

Governed ongoing monitoring: when a new sanctions snapshot activates, monitored
subjects are re-screened and new/changed candidates become review items.

## Flow

```
new snapshot activated -> for each active monitoring subscription:
  re-screen subject.input against the new dataset
  -> for each matching candidate:
       NEW candidate (added)      -> NEW_CANDIDATE alert
       CHANGED candidate (updated)-> CHANGED_CANDIDATE alert
       unchanged + already alerted-> suppressed (no duplicate)
  each alert carries the prior decision and an explanation
  -> compliance review (human)
```

## Invariants (s.6)

- **No silent conversion**: a previously CLEARED case is NEVER automatically turned
  into a confirmed match. A changed candidate on a cleared case raises a review
  alert that RETAINS the prior decision for a human to re-assess.
  `monitoringMayAutoConvertDecision()` always returns false (tested).
- **Duplicate suppression**: an unchanged, already-alerted candidate does not
  re-alert.
- **Prior decisions retained**: the alert includes the prior decision; monitoring
  never overwrites it.
- **Explainability**: every alert states why it was generated (new vs changed).

## Data

`SanctionsMonitoringSubscription` (firm-owned) stores the subject's screening-input
snapshot and the last evaluated snapshot id. Alerts are produced deterministically
by `evaluateMonitoring(subject, newEntries, change)` from the dataset diff
(`SanctionsDatasetDiff`: added/updated/removed Unique IDs).

## Holds and notification

Where the firm's approved policy requires, a monitoring alert can trigger an
operational hold (see `compliance-hold-policy.md`) — e.g. `SANCTIONS_REVIEW_REQUIRED`
— which blocks the configured controls until an authorised reviewer clears it.
Authorised compliance users are notified; the event is audited with safe metadata.

## Status in 3O

The monitoring logic is implemented and fixture-tested. Wiring it to the live
activation trigger and notification delivery is part of live enablement (staging),
behind `sanctions_ongoing_monitoring` (OFF).
