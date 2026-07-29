import type { WorkspaceCapability, WorkspacePersona } from "./workspace-capabilities";
import type { WorkspaceContext } from "./workspace-context";

/**
 * Shared view-model contract for role workspaces (Milestone 3M, s.15).
 *
 * Every role workspace returns a typed envelope of SECTIONS. A section always
 * carries an explicit {@link WorkspaceAvailability}, so the interface can
 * distinguish "operational with zero results" from "we could not load this" from
 * "you are not permitted to see this". Guessing between those is a real
 * operational and confidentiality hazard, so it is modelled, not implied.
 *
 * View models must: require a WorkspaceContext, enforce capability/matter checks,
 * use bounded and explicit selects, return DTOs (never raw Prisma rows, storage
 * keys, raw prompts or unauthorised confidential data), and state capabilities
 * plainly. This module holds the pure contract and the small helpers that build
 * well-formed sections; each role's builder lives under its own folder.
 */

export type WorkspaceAvailability =
  | "operational" // loaded successfully (may legitimately be empty)
  | "degraded" // partial data; a dependency is unhealthy
  | "unavailable" // could not load; treat as unknown, not zero
  | "policy-restricted" // withheld by policy/permission, by design
  | "action-required"; // loaded, and something needs a human

export interface WorkspaceSection<T> {
  /** Stable section id. */
  readonly id: string;
  /** Human title. */
  readonly title: string;
  readonly availability: WorkspaceAvailability;
  /**
   * The section payload. `null` means "no payload" and MUST be read together with
   * `availability`: null + operational => genuinely empty; null + unavailable =>
   * unknown; null + policy-restricted => intentionally withheld.
   */
  readonly data: T | null;
  /** Optional short, non-confidential explanation (e.g. why restricted). */
  readonly note?: string;
}

export interface WorkspaceViewModel {
  readonly persona: WorkspacePersona;
  readonly capabilities: readonly WorkspaceCapability[];
  /** ISO timestamp stamped by the caller after building (kept out of pure logic). */
  readonly generatedAt: string;
  readonly sections: readonly WorkspaceSection<unknown>[];
}

/** A section that loaded successfully. Empty arrays/objects stay operational. */
export function operationalSection<T>(id: string, title: string, data: T): WorkspaceSection<T> {
  return { id, title, availability: "operational", data };
}

/** A section that loaded and needs a human to act. */
export function actionRequiredSection<T>(id: string, title: string, data: T, note?: string): WorkspaceSection<T> {
  return { id, title, availability: "action-required", data, note };
}

/** A section intentionally withheld by policy/permission. Never leaks the payload. */
export function restrictedSection(id: string, title: string, note: string): WorkspaceSection<never> {
  return { id, title, availability: "policy-restricted", data: null, note };
}

/** A section that could not be loaded. Distinct from an empty operational section. */
export function unavailableSection(id: string, title: string, note?: string): WorkspaceSection<never> {
  return { id, title, availability: "unavailable", data: null, note };
}

/** A section built from a degraded dependency (partial data shown with a caveat). */
export function degradedSection<T>(id: string, title: string, data: T, note: string): WorkspaceSection<T> {
  return { id, title, availability: "degraded", data, note };
}

/**
 * Build a section only if the context holds the capability; otherwise return an
 * explicit policy-restricted section. Keeps confidential sections out of a
 * workspace by construction rather than by remembering to check each time.
 */
export function capabilityGatedSection<T>(
  context: WorkspaceContext,
  capability: WorkspaceCapability,
  id: string,
  title: string,
  build: () => WorkspaceSection<T>,
  restrictedNote = "Not available for your workspace.",
): WorkspaceSection<T | never> {
  if (!context.has(capability)) {
    return restrictedSection(id, title, restrictedNote);
  }
  return build();
}
