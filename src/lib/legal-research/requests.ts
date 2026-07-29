/**
 * Research request workflow (Milestone 3P, s.17).
 *
 * A bounded state machine for a research request — not a general workflow engine.
 * Transitions are explicit and validated; an invalid transition is refused.
 */

export const RESEARCH_REQUEST_STATES = [
  "REQUESTED",
  "ASSIGNED",
  "IN_PROGRESS",
  "SOURCES_IDENTIFIED",
  "DRAFT_READY",
  "REVIEW_REQUIRED",
  "APPROVED",
  "REJECTED",
  "COMPLETED",
  "CANCELLED",
] as const;
export type ResearchRequestState = (typeof RESEARCH_REQUEST_STATES)[number];

const TRANSITIONS: Readonly<Record<ResearchRequestState, readonly ResearchRequestState[]>> = {
  REQUESTED: ["ASSIGNED", "CANCELLED"],
  ASSIGNED: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["SOURCES_IDENTIFIED", "CANCELLED"],
  SOURCES_IDENTIFIED: ["DRAFT_READY", "CANCELLED"],
  DRAFT_READY: ["REVIEW_REQUIRED", "CANCELLED"],
  REVIEW_REQUIRED: ["APPROVED", "REJECTED", "CANCELLED"],
  APPROVED: ["COMPLETED"],
  REJECTED: ["IN_PROGRESS", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export function canTransition(from: ResearchRequestState, to: ResearchRequestState): boolean {
  return TRANSITIONS[from].includes(to);
}

export function nextStates(from: ResearchRequestState): readonly ResearchRequestState[] {
  return TRANSITIONS[from];
}

export function isTerminal(state: ResearchRequestState): boolean {
  return TRANSITIONS[state].length === 0;
}
