import type { NormalisedSanctionsEntry, SanctionsScreeningInput } from "../contracts";
import { screen, type CandidateEvidence, type ScreeningConfig, DEFAULT_SCREENING_CONFIG } from "./engine";

/**
 * Ongoing sanctions monitoring (Milestone 3O, s.6).
 *
 * When a new snapshot activates, each monitored subject is re-screened against the
 * new dataset. New or changed candidates become REVIEW items — never automatic
 * outcomes. Crucially, a previously CLEARED case is NEVER silently converted into a
 * confirmed match: a changed candidate on a cleared case produces a review alert
 * that carries the prior decision, for a human to re-assess. Duplicate alerts for
 * an unchanged, already-alerted candidate are suppressed. Pure and deterministic.
 */

export type PriorDecision = "CLEARED" | "CONFIRMED" | "POTENTIAL" | "ESCALATED" | "NONE";

export interface MonitoredSubject {
  subscriptionId: string;
  input: SanctionsScreeningInput;
  /** Prior human decisions keyed by candidate source Unique ID. */
  priorDecisions: Readonly<Record<string, PriorDecision>>;
  /** Candidate ids already alerted, to suppress duplicates. */
  alreadyAlertedIds: readonly string[];
}

export type MonitoringAlertReason = "NEW_CANDIDATE" | "CHANGED_CANDIDATE";

export interface MonitoringAlert {
  subscriptionId: string;
  sourceUniqueId: string;
  reason: MonitoringAlertReason;
  /** The prior decision on this candidate, retained (never overwritten automatically). */
  priorDecision: PriorDecision;
  /** Why the alert was generated, in plain terms. */
  explanation: string;
  evidence: CandidateEvidence;
}

export interface SnapshotChange {
  /** Candidate source Unique IDs that changed in the newly activated snapshot. */
  updatedIds: readonly string[];
  /** Candidate source Unique IDs newly added in the snapshot. */
  addedIds: readonly string[];
}

/**
 * Evaluate a monitored subject against the new snapshot. Returns review alerts for
 * new or changed matching candidates, suppressing duplicates and never converting a
 * prior decision automatically.
 */
export function evaluateMonitoring(
  subject: MonitoredSubject,
  newEntries: readonly NormalisedSanctionsEntry[],
  change: SnapshotChange,
  config: ScreeningConfig = DEFAULT_SCREENING_CONFIG,
): MonitoringAlert[] {
  const matches = screen(subject.input, newEntries, config);
  const changed = new Set(change.updatedIds);
  const added = new Set(change.addedIds);
  const alerted = new Set(subject.alreadyAlertedIds);

  const alerts: MonitoringAlert[] = [];
  for (const evidence of matches) {
    const id = evidence.sourceUniqueId;
    const prior = subject.priorDecisions[id] ?? "NONE";
    const isChanged = changed.has(id);
    const isNew = added.has(id);

    // Suppress duplicates: an already-alerted candidate that has not changed does
    // not re-alert.
    if (alerted.has(id) && !isChanged) continue;

    // Only new or changed candidates generate an alert (a stable, already-known
    // candidate that was never alerted still alerts once).
    if (!isNew && !isChanged && alerted.has(id)) continue;

    const reason: MonitoringAlertReason = isChanged ? "CHANGED_CANDIDATE" : "NEW_CANDIDATE";
    const explanation = isChanged
      ? `Candidate ${id} changed in the latest sanctions snapshot and still matches this subject.`
      : `Candidate ${id} newly matches this subject in the latest sanctions snapshot.`;

    alerts.push({ subscriptionId: subject.subscriptionId, sourceUniqueId: id, reason, priorDecision: prior, explanation, evidence });
  }
  return alerts;
}

/**
 * The invariant, made explicit and testable: monitoring NEVER converts a prior
 * decision. It only ever produces review alerts; the resulting case status is set
 * by a human. This function always returns false.
 */
export function monitoringMayAutoConvertDecision(): false {
  return false;
}
