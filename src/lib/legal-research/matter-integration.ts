import type { WorkspaceContext } from "@/lib/workspaces/workspace-context";
import { canUseResearch, canApproveResearchMemo } from "./entitlements";

/**
 * Matter research integration gates (Milestone 3P, s.16).
 *
 * Whether a person may open research from a matter, save an authority to it, or
 * attach an approved memo. Every gate requires research capability (which excludes
 * System Administrators) AND that the underlying matter access check has passed —
 * this module never bypasses matter access; it composes with it. Pure and
 * testable; the caller supplies the result of the real matter-access check.
 */

export interface MatterResearchGateInput {
  workspace: Pick<WorkspaceContext, "has">;
  /** The result of the caller's server-side matter-access check for this matter. */
  hasMatterAccess: boolean;
}

export function canOpenResearchFromMatter(input: MatterResearchGateInput): boolean {
  return input.hasMatterAccess && canUseResearch(input.workspace);
}

export function canSaveAuthorityToMatter(input: MatterResearchGateInput): boolean {
  return input.hasMatterAccess && canUseResearch(input.workspace);
}

export function canCreateResearchRequest(input: MatterResearchGateInput): boolean {
  return input.hasMatterAccess && canUseResearch(input.workspace);
}

/** Attaching an APPROVED memo to a matter needs matter access AND senior review rights. */
export function canAttachApprovedMemo(input: MatterResearchGateInput): boolean {
  return input.hasMatterAccess && canApproveResearchMemo(input.workspace);
}

/** Whether approved research may be used as drafting context for a matter. */
export function canUseResearchAsDraftingContext(input: MatterResearchGateInput): boolean {
  return input.hasMatterAccess && canUseResearch(input.workspace);
}
