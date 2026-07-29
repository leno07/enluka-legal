import type { WorkspaceContext } from "@/lib/workspaces/workspace-context";
import type { LegalResearchContext, LegalResearchProvider, ResearchJurisdiction } from "./contracts";
import { runResearchSearch } from "./research-service";
import {
  DeterministicMemoGenerator,
  generateResearchMemo,
  reviewResearchMemo,
  type ResearchMemoGenerator,
  type SelectedAuthority,
} from "./memo-workflow";

/**
 * Deterministic research end-to-end flow (Milestone 3Q-R1, s.12).
 *
 * Orchestrates the whole governed flow with fixtures and the fake generator, so it
 * can be verified before any live provider:
 *
 *   request -> jurisdiction -> matter authorisation -> entitlement resolution
 *   -> fixture search -> authority selection -> governed fake memo
 *   -> citation validation -> REVIEW_REQUIRED -> senior review -> approve/reject
 *   -> matter link -> audit.
 *
 * It never invents citations, never auto-approves, never claims exhaustiveness or
 * good law, and never produces final client advice. Pure orchestration returning a
 * step log and an audit trail; the caller persists via the repository.
 */

export type FlowStepStatus = "OK" | "BLOCKED" | "SKIPPED";

export interface FlowStep {
  name: string;
  status: FlowStepStatus;
  detail: string;
}

export interface AuditEntry {
  action: string;
  entityType: string;
}

export interface ResearchE2EResult {
  completed: boolean;
  blockedAt: string | null;
  steps: FlowStep[];
  selectedAuthorityIds: string[];
  memoReviewState: "NONE" | "REVIEW_REQUIRED" | "APPROVED" | "REJECTED";
  approved: boolean;
  linkedToMatter: boolean;
  auditTrail: AuditEntry[];
}

export interface ResearchE2EInput {
  workspace: Pick<WorkspaceContext, "has">;
  context: LegalResearchContext;
  hasMatterAccess: boolean;
  matterId: string;
  question: string;
  jurisdiction: ResearchJurisdiction | null;
  searchTerms: string;
  /** Which returned authority ids to select for the memo. */
  selectAuthorityIds?: readonly string[];
  reviewer: { workspace: Pick<WorkspaceContext, "has">; reason?: string };
  approve: boolean;
}

export async function runResearchE2E(
  deps: { providers: readonly LegalResearchProvider[]; generator?: ResearchMemoGenerator },
  input: ResearchE2EInput,
): Promise<ResearchE2EResult> {
  const steps: FlowStep[] = [];
  const audit: AuditEntry[] = [];
  const generator = deps.generator ?? new DeterministicMemoGenerator();

  const blocked = (name: string, detail: string): ResearchE2EResult => {
    steps.push({ name, status: "BLOCKED", detail });
    return { completed: false, blockedAt: name, steps, selectedAuthorityIds: [], memoReviewState: "NONE", approved: false, linkedToMatter: false, auditTrail: audit };
  };

  // 1. Matter authorisation.
  if (!input.hasMatterAccess) return blocked("matter-authorisation", "No matter access.");
  steps.push({ name: "matter-authorisation", status: "OK", detail: `Matter ${input.matterId} authorised.` });

  // 2. Search across entitled providers (fixtures) — keeps per-provider results.
  const search = await runResearchSearch({ workspace: input.workspace, providers: deps.providers, request: { queryText: input.searchTerms, jurisdiction: input.jurisdiction ?? undefined }, context: input.context });
  if (!search.entitled) return blocked("entitlement", "Workspace cannot use research.");
  audit.push({ action: "RESEARCH_SEARCH", entityType: "LegalResearchRun" });
  const available = search.perProvider.filter((p) => p.available);
  const allAuthorities = available.flatMap((p) => p.authorities);
  steps.push({ name: "search", status: "OK", detail: `${available.length} provider(s) available; ${allAuthorities.length} authorities.` });

  // 3. Authority selection (human picks; default to all returned).
  const selectedAuthorities: SelectedAuthority[] = allAuthorities
    .filter((a) => !input.selectAuthorityIds || input.selectAuthorityIds.includes(a.authorityId))
    .map((a) => ({ id: a.authorityId, neutralCitation: a.neutralCitation, title: a.title }));
  if (selectedAuthorities.length === 0) return blocked("selection", "No authorities selected.");
  steps.push({ name: "selection", status: "OK", detail: `${selectedAuthorities.length} authority(ies) selected.` });

  // 4. Governed memo generation (fake) + structural citation validation.
  const memo = await generateResearchMemo({ generator }, {
    workspace: input.workspace,
    hasMatterAccess: input.hasMatterAccess,
    question: input.question,
    jurisdiction: input.jurisdiction,
    selectedAuthorities,
    providersUsed: available.map((p) => p.providerKey),
  });
  if (!memo.ok) return blocked("memo-generation", `Memo blocked: ${memo.code}.`);
  audit.push({ action: "RESEARCH_MEMO_DRAFTED", entityType: "LegalResearchMemo" });
  steps.push({ name: "memo-generation", status: "OK", detail: "Draft memo generated (REVIEW_REQUIRED)." });

  // 5. Senior review — never auto-approves.
  const review = reviewResearchMemo({ workspace: input.reviewer.workspace, draft: memo.draft, reason: input.approve ? input.reviewer.reason : "not approved" });
  let memoReviewState: ResearchE2EResult["memoReviewState"] = "REVIEW_REQUIRED";
  let approved = false;
  let linked = false;
  if (input.approve) {
    if (review.approved) {
      memoReviewState = "APPROVED";
      approved = true;
      audit.push({ action: "RESEARCH_MEMO_APPROVED", entityType: "LegalResearchReview" });
      steps.push({ name: "review", status: "OK", detail: "Approved by senior reviewer." });
      // 6. Matter link.
      linked = true;
      audit.push({ action: "RESEARCH_MEMO_LINKED", entityType: "Matter" });
      steps.push({ name: "matter-link", status: "OK", detail: `Approved memo linked to matter ${input.matterId}.` });
    } else {
      steps.push({ name: "review", status: "BLOCKED", detail: `Approval refused: ${review.code}.` });
      return { completed: false, blockedAt: "review", steps, selectedAuthorityIds: selectedAuthorities.map((a) => a.id), memoReviewState, approved, linkedToMatter: false, auditTrail: audit };
    }
  } else {
    memoReviewState = "REJECTED";
    audit.push({ action: "RESEARCH_MEMO_REJECTED", entityType: "LegalResearchReview" });
    steps.push({ name: "review", status: "OK", detail: "Memo rejected by reviewer." });
  }

  return { completed: true, blockedAt: null, steps, selectedAuthorityIds: selectedAuthorities.map((a) => a.id), memoReviewState, approved, linkedToMatter: linked, auditTrail: audit };
}
