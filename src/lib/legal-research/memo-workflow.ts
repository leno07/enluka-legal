import type { WorkspaceContext } from "@/lib/workspaces/workspace-context";
import { canRequestResearchMemo } from "./entitlements";
import {
  validateMemoCitations,
  scanMemoLanguage,
  evaluateMemoApproval,
  type ResearchMemoMetadata,
  type MemoCitationCheck,
  type MemoLanguageScan,
} from "./memos";
import type { ResearchJurisdiction } from "./contracts";

/**
 * Governed AI research-memo workflow (Milestone 3Q, Gate A s.9).
 *
 * The real application workflow, initially supporting a deterministic fake
 * generator. It enforces the governance from 3P at runtime: memo citations MUST be
 * from the human-selected authority set (structural no-invention), forbidden
 * language is scanned, the draft is always REVIEW_REQUIRED, and approval is a
 * separate senior-reviewer decision. It never auto-approves, never invents
 * citations, never claims exhaustiveness or good law, and never bypasses
 * entitlement or matter access.
 */

export interface SelectedAuthority {
  id: string;
  neutralCitation: string | null;
  title: string;
}

export interface ResearchMemoGenerator {
  /** Produce a draft memo that cites ONLY the provided selected authorities. */
  generate(input: {
    question: string;
    jurisdiction: ResearchJurisdiction | null;
    selectedAuthorities: readonly SelectedAuthority[];
  }): Promise<{
    bodyText: string;
    citedAuthorityIds: readonly string[];
    limitations: readonly string[];
    missingSources: readonly string[];
    unsupportedPoints: readonly string[];
    provider: string;
    model: string;
    promptVersion: number;
  }>;
}

/**
 * A deterministic fake generator. It organises the selected authorities into a
 * source-linked draft and NEVER cites anything outside the selected set, so the
 * structural guard always passes for it. It uses cautious, non-exhaustive,
 * non-advice language.
 */
export class DeterministicMemoGenerator implements ResearchMemoGenerator {
  async generate(input: {
    question: string;
    jurisdiction: ResearchJurisdiction | null;
    selectedAuthorities: readonly SelectedAuthority[];
  }) {
    const lines = input.selectedAuthorities.map(
      (a) => `- ${a.title}${a.neutralCitation ? ` (${a.neutralCitation})` : ""}: relevant to the question, subject to review.`,
    );
    const bodyText =
      `Research question: ${input.question}\n\n` +
      `The following selected authorities appear relevant, subject to verification and solicitor review:\n` +
      lines.join("\n") +
      `\n\nThis draft is not exhaustive and is not legal advice; treatment must be confirmed.`;
    return {
      bodyText,
      citedAuthorityIds: input.selectedAuthorities.map((a) => a.id),
      limitations: ["Coverage is not exhaustive.", "Citation treatment must be confirmed by a licensed source or qualified review."],
      missingSources: [],
      unsupportedPoints: [],
      provider: "fake",
      model: "deterministic",
      promptVersion: 1,
    };
  }
}

export type MemoDraft = Readonly<{
  metadata: ResearchMemoMetadata;
  bodyText: string;
  citationCheck: MemoCitationCheck;
  languageScan: MemoLanguageScan;
}>;

export type MemoWorkflowResult =
  | Readonly<{ ok: true; draft: MemoDraft }>
  | Readonly<{ ok: false; code: "NOT_ENTITLED" | "NO_MATTER_ACCESS" | "INVENTED_CITATION"; reason: string }>;

/**
 * Generate a governed research-memo draft. Fails closed on entitlement/matter
 * access, and rejects any generator output that cites outside the selected set.
 */
export async function generateResearchMemo(
  deps: { generator: ResearchMemoGenerator },
  input: {
    workspace: Pick<WorkspaceContext, "has">;
    hasMatterAccess: boolean;
    question: string;
    jurisdiction: ResearchJurisdiction | null;
    selectedAuthorities: readonly SelectedAuthority[];
    providersUsed: readonly string[];
  },
): Promise<MemoWorkflowResult> {
  if (!input.hasMatterAccess) {
    return { ok: false, code: "NO_MATTER_ACCESS", reason: "You do not have access to this matter." };
  }
  if (!canRequestResearchMemo(input.workspace)) {
    return { ok: false, code: "NOT_ENTITLED", reason: "Your workspace cannot request a research memo." };
  }

  const generated = await deps.generator.generate({
    question: input.question,
    jurisdiction: input.jurisdiction,
    selectedAuthorities: input.selectedAuthorities,
  });

  const selectedIds = input.selectedAuthorities.map((a) => a.id);
  const citationCheck = validateMemoCitations(generated.citedAuthorityIds, selectedIds);
  if (!citationCheck.valid) {
    // Structural guarantee: a memo can never cite an authority outside the human
    // selection. A generator that does is rejected, not shown.
    return { ok: false, code: "INVENTED_CITATION", reason: `Generator cited unsupported authorities: ${citationCheck.unsupportedCitations.join(", ")}.` };
  }

  const languageScan = scanMemoLanguage(generated.bodyText, false);

  const metadata: ResearchMemoMetadata = {
    aiGenerated: true,
    researchQuestion: input.question,
    jurisdiction: input.jurisdiction,
    providersUsed: input.providersUsed,
    authoritiesSelected: selectedIds,
    neutralCitations: input.selectedAuthorities.map((a) => a.neutralCitation).filter((c): c is string => !!c),
    sourceLinks: [],
    retrievalTimestamps: [],
    quotationProvenance: [],
    citationTreatments: [],
    unsupportedPoints: generated.unsupportedPoints,
    missingSources: generated.missingSources,
    limitations: generated.limitations,
    reviewer: null,
    reviewState: "REVIEW_REQUIRED",
    approvalState: "NOT_APPROVED",
    promptVersion: generated.promptVersion,
    model: generated.model,
    provider: generated.provider,
  };

  return { ok: true, draft: { metadata, bodyText: generated.bodyText, citationCheck, languageScan } };
}

export type MemoApprovalResult = Readonly<{ approved: boolean; code: string; reason: string }>;

/**
 * Approve or reject a memo draft. Never auto-approves: requires a senior reviewer,
 * all citations supported, a clean language scan and a reason (via the 3P gate).
 */
export function reviewResearchMemo(input: {
  workspace: Pick<WorkspaceContext, "has">;
  draft: MemoDraft;
  reason?: string;
}): MemoApprovalResult {
  const canApprove = input.workspace.has("ai.reviewHighRisk");
  const decision = evaluateMemoApproval({
    canApprove,
    citationCheck: input.draft.citationCheck,
    languageScan: input.draft.languageScan,
    reason: input.reason,
  });
  return { approved: decision.allowed, code: decision.code, reason: decision.reason };
}
