/**
 * Workspace capability model (Milestone 3M).
 *
 * A *capability* is a single, server-evaluated grant that a workspace persona may
 * or may not hold. Capabilities are the vocabulary the role-aware workspaces use
 * to decide what a person may see and do. They are deliberately SEPARATE from the
 * ability to administer the platform, because administrative authority must never
 * automatically grant access to confidential matter content (Constitution s.8,
 * priority 1). A System Administrator can operate the platform without ever being
 * handed a client's privileged documents.
 *
 * This module is PURE: no Prisma, no request objects, no environment reads. It is
 * the single source of truth mapping a {@link WorkspacePersona} to its capability
 * set, so the mapping can be unit-tested exhaustively. Capabilities gate product
 * behaviour; they never replace the per-request RBAC, tenant-scope and
 * matter-access checks that every service and route still performs.
 */

export type WorkspacePersona =
  | "SYSTEM_ADMIN"
  | "PRACTICE_ADMIN"
  | "SOLICITOR"
  | "PARALEGAL"
  | "CLIENT"
  // Milestone 3N: the compliance persona is now fully implemented (was
  // COMPLIANCE_OFFICER_READY, a reserved placeholder, in 3M).
  | "COMPLIANCE_OFFICER";

/**
 * The complete, closed set of workspace capabilities. Grouped by concern in the
 * comments; the string values are stable identifiers used in tests and audit.
 */
export type WorkspaceCapability =
  // Platform operations (System Administrator).
  | "platform.operations" // environment / web / worker / scheduler / queue health
  | "platform.userAccess" // manage users, roles and teams
  | "platform.featureFlags" // view feature-flag state
  | "platform.auditSearch" // search the audit trail (metadata, not matter content)
  | "platform.integrations" // integration health and configuration
  | "ai.governanceOperations" // provider status, kill switch, prompt versions, incidents (aggregate)
  // Firm operations (Practice Administrator).
  | "firm.operations" // firm-wide matter oversight, workload, intake conversion
  | "firm.financialOversight" // WIP / billing EXCEPTIONS in aggregate (not per-matter ledgers)
  // Confidential matter work (legal professionals only).
  | "matter.confidentialContent" // read matter documents / notes / chronology, subject to matter access
  | "matter.legalWork" // progress a matter: directions, tasks, drafts
  | "matter.legalHoldAuthority" // apply or release a legal hold
  | "finance.operations" // record time, run the billing workflow
  // Governed AI review.
  | "ai.prepare" // request LOW / MEDIUM AI preparation
  | "ai.reviewStandard" // approve LOW / MEDIUM AI outputs
  | "ai.reviewHighRisk" // approve HIGH-risk AI outputs (deadline / conflict / billing)
  // Compliance (Milestone 3N). `compliance.decisions` is the umbrella material
  // authority; the granular capabilities below shape the Compliance Workspace.
  | "compliance.decisions" // umbrella: make AML / conflict-clearance / sanctions decisions
  | "compliance.viewCases"
  | "compliance.reviewSanctions" // open and assess a sanctions candidate (never auto-clear)
  | "compliance.requestInformation"
  | "compliance.recordDecisions" // record a compliance decision (immutable history)
  | "compliance.escalateMlro"
  | "compliance.viewIdentityStatus"
  | "compliance.viewPepStatus"
  | "compliance.viewSourceOfFunds"
  | "compliance.managePolicies"
  | "compliance.viewAuditEvidence"
  // Client portal.
  | "client.portal"; // the restricted client projection only

/**
 * Persona -> capability set. Read carefully: the security posture of the whole
 * workspace layer lives here.
 *
 * SYSTEM_ADMIN intentionally has NO matter, finance, legal-hold, compliance or
 * high-risk-AI capability. It operates the platform on aggregate, non-confidential
 * signals. This is the deliberate closure of the "admin sees everything" gap.
 */
const PERSONA_CAPABILITIES: Readonly<Record<WorkspacePersona, readonly WorkspaceCapability[]>> = {
  SYSTEM_ADMIN: [
    "platform.operations",
    "platform.userAccess",
    "platform.featureFlags",
    "platform.auditSearch",
    "platform.integrations",
    "ai.governanceOperations",
  ],
  PRACTICE_ADMIN: [
    "firm.operations",
    "firm.financialOversight",
    "platform.auditSearch",
    "ai.governanceOperations",
    "matter.confidentialContent",
    "matter.legalWork",
    "matter.legalHoldAuthority",
    "finance.operations",
    "ai.prepare",
    "ai.reviewStandard",
    "ai.reviewHighRisk",
  ],
  SOLICITOR: [
    "matter.confidentialContent",
    "matter.legalWork",
    "finance.operations",
    "ai.prepare",
    "ai.reviewStandard",
    "ai.reviewHighRisk",
  ],
  PARALEGAL: [
    "matter.confidentialContent",
    "matter.legalWork",
    "ai.prepare",
    "ai.reviewStandard",
  ],
  CLIENT: ["client.portal"],
  // Milestone 3N: the compliance officer's full grant set. It is deliberately a
  // compliance-only authority: it does NOT include matter.confidentialContent,
  // finance, legal-hold or high-risk-AI review. A compliance officer reviews
  // compliance subjects, candidates and cases (firm-scoped), records immutable
  // decisions and escalates to the MLRO; the AI may explain a candidate but never
  // clears or confirms it.
  COMPLIANCE_OFFICER: [
    "compliance.decisions",
    "compliance.viewCases",
    "compliance.reviewSanctions",
    "compliance.requestInformation",
    "compliance.recordDecisions",
    "compliance.escalateMlro",
    "compliance.viewIdentityStatus",
    "compliance.viewPepStatus",
    "compliance.viewSourceOfFunds",
    "compliance.managePolicies",
    "compliance.viewAuditEvidence",
    "platform.auditSearch",
    "ai.governanceOperations",
  ],
};

const PERSONA_CAPABILITY_SETS = ((): Record<WorkspacePersona, ReadonlySet<WorkspaceCapability>> => {
  const sets = {} as Record<WorkspacePersona, ReadonlySet<WorkspaceCapability>>;
  for (const persona of Object.keys(PERSONA_CAPABILITIES) as WorkspacePersona[]) {
    sets[persona] = new Set(PERSONA_CAPABILITIES[persona]);
  }
  return sets;
})();

/** The capabilities a persona holds (a defensive copy; never mutated by callers). */
export function capabilitiesFor(persona: WorkspacePersona): readonly WorkspaceCapability[] {
  return [...PERSONA_CAPABILITIES[persona]];
}

/** Whether a persona holds a specific capability. */
export function personaHasCapability(
  persona: WorkspacePersona,
  capability: WorkspaceCapability,
): boolean {
  return PERSONA_CAPABILITY_SETS[persona].has(capability);
}

/**
 * Capabilities that must NEVER be held by a purely administrative persona. Used by
 * the security tests to lock the separation of administration from confidential
 * legal, financial and compliance authority (Constitution s.5, priority 1 and 4).
 */
export const CONFIDENTIAL_OR_MATERIAL_CAPABILITIES: readonly WorkspaceCapability[] = [
  "matter.confidentialContent",
  "matter.legalWork",
  "matter.legalHoldAuthority",
  "finance.operations",
  "ai.reviewHighRisk",
  "compliance.decisions",
  "compliance.reviewSanctions",
  "compliance.recordDecisions",
  "compliance.escalateMlro",
];
