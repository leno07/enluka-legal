import { z } from "zod";
import type { AiTask } from "./contracts";

/**
 * Versioned prompt registry. Prompts and their input/output schemas live here,
 * never inside route handlers or React components. Each prompt is immutable once
 * registered; a change means a new version. Only `matter_summary_v1` is wired to
 * execute in Milestone 3A; the others are registered (schema + provenance) so the
 * catalogue and governance views are complete, but are not yet executable.
 */
export type PromptDefinition = Readonly<{
  key: string;
  version: number;
  task: AiTask;
  description: string;
  /** Governed template body. Provenance only; contains no client content. */
  body: string;
  inputSchema: z.ZodTypeAny;
  outputSchema: z.ZodTypeAny;
  /** Whether the run service may execute this prompt in this milestone. */
  executable: boolean;
  defaultModel: string;
}>;

/** Citation shape shared by executable prompts; matches SourceCitation. */
const CitationSchema = z.object({
  documentId: z.string().min(1),
  documentVersionId: z.string().min(1),
  sourceTitle: z.string().min(1),
  locator: z.string().min(1),
  excerpt: z.string().max(500).optional(),
});

// --- matter_summary_v1 (executable) ----------------------------------------

export const MatterSummaryInput = z.object({
  matterId: z.string().min(1),
  question: z.string().max(2000).optional(),
});

export const MatterSummaryOutput = z.object({
  summary: z.string().min(1).max(4000),
  keyPoints: z.array(z.string().min(1)).max(12),
  openQuestions: z.array(z.string().min(1)).max(12),
  citations: z.array(CitationSchema).max(50),
});

export type MatterSummaryInputType = z.infer<typeof MatterSummaryInput>;
export type MatterSummaryOutputType = z.infer<typeof MatterSummaryOutput>;

const MATTER_SUMMARY_BODY = `You are a governed legal-operations assistant for a UK law firm.
Summarise ONLY the supplied, authorised matter context. Do not use outside knowledge.
Every material statement must cite a supplied source by its documentId, documentVersionId and locator.
If the context does not support an answer, say so plainly rather than inventing facts.
Never give final legal advice, never propose deadlines, and never take any action.
Return JSON matching the required schema exactly.`;

// --- Registered-only prompts (not executable in 3A) ------------------------

const DOCUMENT_SUMMARY_OUTPUT = z.object({
  summary: z.string(),
  citations: z.array(z.object({ documentId: z.string(), documentVersionId: z.string(), locator: z.string() })),
});

export const ClientUpdateDraftInput = z.object({ matterId: z.string().min(1) });
export const ClientUpdateDraftOutput = z.object({
  draft: z.string().min(1).max(6000),
  assumptions: z.array(z.string().min(1)).max(20),
  omissions: z.array(z.string().min(1)).max(20),
  citations: z.array(CitationSchema).max(50),
});
export type ClientUpdateDraftOutputType = z.infer<typeof ClientUpdateDraftOutput>;

const CLIENT_UPDATE_DRAFT_BODY = `You are a governed legal-operations assistant for a UK law firm.
Draft a clear, client-friendly update for the matter using ONLY the supplied, authorised facts. Cite each supporting source.
State any assumptions and any facts you deliberately omitted (for privilege, confidentiality or sensitivity).
Do NOT imply an outcome or certainty the sources do not support. Do NOT send anything — a fee earner reviews, edits and sends. Return JSON matching the schema exactly.`;

export const BillingNarrativeInput = z.object({ matterId: z.string().min(1) });
export const BillingNarrativeOutput = z.object({
  narrative: z.string().min(1).max(4000),
  basis: z.array(z.string().min(1)).max(30),
  citations: z.array(CitationSchema).max(50),
});
export type BillingNarrativeOutputType = z.infer<typeof BillingNarrativeOutput>;

const BILLING_NARRATIVE_BODY = `You are a governed legal-operations assistant for a UK law firm.
Draft a proposed billing narrative for the matter's work using ONLY the supplied, authorised facts, in plain, defensible language suitable for a client bill.
List the basis (the items of work the narrative reflects) and cite each supporting source.
Do NOT invent work, amounts or rates. Do NOT post any ledger, move money or finalise a bill — a person reviews and a finance service does that. Return JSON matching the schema exactly.`;

export const MatterQuestionInput = z.object({
  matterId: z.string().min(1),
  question: z.string().min(1).max(2000),
});

export const MatterQuestionOutput = z.object({
  answer: z.string().min(1).max(4000),
  citations: z.array(CitationSchema).max(50),
  evidenceAvailable: z.boolean(),
});

export type MatterQuestionInputType = z.infer<typeof MatterQuestionInput>;
export type MatterQuestionOutputType = z.infer<typeof MatterQuestionOutput>;

// --- conflict_parties_v1 (executable; name extraction only) -----------------

export const ConflictPartiesInput = z.object({ enquiryText: z.string().min(1).max(20000) });
export const ConflictPartiesOutput = z.object({
  names: z.array(z.string().min(1).max(200)).max(100),
  citations: z.array(CitationSchema).max(50),
});
export type ConflictPartiesOutputType = z.infer<typeof ConflictPartiesOutput>;

const CONFLICT_PARTIES_BODY = `You are a governed legal-operations assistant for a UK law firm.
From the enquiry text ONLY, extract the names of every party mentioned: the prospective client, opponents, related companies and individuals.
Return only names, exactly as written, with no analysis. Do NOT decide whether there is a conflict — a deterministic search and a human handle that.
Return JSON matching the schema exactly.`;

// --- document_analysis_v1 (executable; atomic candidates) -------------------

export const CANDIDATE_TYPES = [
  "PARTY",
  "KEY_FACT",
  "OBLIGATION",
  "MONETARY_AMOUNT",
  "ISSUE",
  "CHRONOLOGY_EVENT",
  "TASK_PROPOSAL",
  "DOCUMENT_CLASSIFICATION",
  "METADATA_SUGGESTION",
] as const;

export const DocumentAnalysisInput = z.object({
  matterId: z.string().min(1),
  documentId: z.string().min(1),
  documentVersionId: z.string().min(1),
});

const DocumentCandidateItem = z.object({
  type: z.enum(CANDIDATE_TYPES),
  label: z.string().min(1).max(500),
  detail: z.string().max(2000).nullable().optional(),
  documentId: z.string().min(1),
  documentVersionId: z.string().min(1),
  sourceLocator: z.string().min(1),
  sourceWording: z.string().min(1).max(2000),
  confidence: z.enum(["HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
});

export const DocumentAnalysisOutput = z.object({
  candidates: z.array(DocumentCandidateItem).max(100),
  citations: z.array(CitationSchema).max(100),
});

export type DocumentAnalysisOutputType = z.infer<typeof DocumentAnalysisOutput>;

const DOCUMENT_ANALYSIS_BODY = `You are a governed legal-operations assistant for a UK law firm.
From the supplied, authorised document version ONLY, extract ATOMIC candidates a professional can verify individually: parties, key facts, obligations, monetary amounts, issues, chronology events, task proposals, a document classification and metadata suggestions.
For each candidate give its type, a short label, optional detail, the exact source wording and its locator. Do not invent facts and do not summarise into one block.
Never take any action or state that anything has been changed. Cite every source. Return JSON matching the schema exactly.`;

// --- deadline_candidates_v1 (executable; extraction only) -------------------

export const DeadlineCandidatesInput = z.object({ matterId: z.string().min(1) });

const DeadlineCandidateItem = z.object({
  obligation: z.string().min(1).max(1000),
  responsibleParty: z.string().max(200).optional(),
  triggeringEvent: z.string().max(500).optional(),
  /** An absolute date the order states, ISO (YYYY-MM-DD), if any. */
  statedDate: z.string().max(40).nullable().optional(),
  /** A relative expression the order uses, e.g. "28 days", if any. */
  relativeRule: z.string().max(200).nullable().optional(),
  documentId: z.string().min(1),
  documentVersionId: z.string().min(1),
  sourceLocator: z.string().min(1),
  sourceWording: z.string().min(1).max(2000),
  confidence: z.enum(["HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
});

export const DeadlineCandidatesOutput = z.object({
  candidates: z.array(DeadlineCandidateItem).max(50),
  citations: z.array(CitationSchema).max(50),
});

export type DeadlineCandidatesOutputType = z.infer<typeof DeadlineCandidatesOutput>;

const DEADLINE_CANDIDATES_BODY = `You are a governed legal-operations assistant for a UK law firm.
From the supplied, authorised court order sources ONLY, extract each obligation with a deadline as a CANDIDATE.
For each candidate give: the obligation, the responsible party, the triggering event, any date the order STATES verbatim, any RELATIVE expression it uses (e.g. "28 days"), the exact source wording and its locator.
Do NOT calculate final dates yourself and do NOT invent dates — the system calculates dates deterministically and a person validates them.
Never state that a deadline has been created. Cite every source. Return JSON matching the schema exactly.`;

const MATTER_QUESTIONS_BODY = `You are a governed legal-operations assistant for a UK law firm.
Answer the question ONLY from the supplied, authorised matter sources. Do not use outside knowledge.
Cite every supporting source by its documentId, documentVersionId and locator.
If the sources do not answer the question, set evidenceAvailable to false and say the evidence is unavailable rather than guessing.
Never give final legal advice, never propose deadlines, and never take any action. Return JSON matching the schema exactly.`;

const REGISTRY: readonly PromptDefinition[] = [
  {
    key: "matter_summary_v1",
    version: 1,
    task: "MATTER_SUMMARY",
    description: "Source-linked summary of an authorised matter context.",
    body: MATTER_SUMMARY_BODY,
    inputSchema: MatterSummaryInput,
    outputSchema: MatterSummaryOutput,
    executable: true,
    defaultModel: "balanced-private",
  },
  {
    key: "document_summary_v1",
    version: 1,
    task: "DOCUMENT_SUMMARY",
    description: "Source-linked summary of a single authorised document version.",
    body: "Registered in Milestone 3A; superseded by document_analysis_v1 for review.",
    inputSchema: z.object({ documentId: z.string(), documentVersionId: z.string() }),
    outputSchema: DOCUMENT_SUMMARY_OUTPUT,
    executable: false,
    defaultModel: "balanced-private",
  },
  {
    key: "document_analysis_v1",
    version: 1,
    task: "DOCUMENT_SUMMARY",
    description: "Extract atomic, individually reviewable candidates from an authorised document version.",
    body: DOCUMENT_ANALYSIS_BODY,
    inputSchema: DocumentAnalysisInput,
    outputSchema: DocumentAnalysisOutput,
    executable: true,
    defaultModel: "balanced-private",
  },
  {
    key: "deadline_candidates_v1",
    version: 1,
    task: "DEADLINE_CANDIDATE",
    description: "Extract deadline candidates from an authorised court order (extraction only; dates are calculated deterministically and validated by a human).",
    body: DEADLINE_CANDIDATES_BODY,
    inputSchema: DeadlineCandidatesInput,
    outputSchema: DeadlineCandidatesOutput,
    executable: true,
    defaultModel: "high-accuracy-private",
  },
  {
    key: "client_update_draft_v1",
    version: 1,
    task: "CLIENT_UPDATE_DRAFT",
    description: "Draft a client-friendly update from authorised facts, for fee-earner review. No external send.",
    body: CLIENT_UPDATE_DRAFT_BODY,
    inputSchema: ClientUpdateDraftInput,
    outputSchema: ClientUpdateDraftOutput,
    executable: true,
    defaultModel: "balanced-private",
  },
  {
    key: "billing_narrative_v1",
    version: 1,
    task: "BILLING_PROPOSAL",
    description: "Draft a proposed billing narrative from authorised facts, for finance review. No ledger posting.",
    body: BILLING_NARRATIVE_BODY,
    inputSchema: BillingNarrativeInput,
    outputSchema: BillingNarrativeOutput,
    executable: true,
    defaultModel: "balanced-private",
  },
  {
    key: "conflict_parties_v1",
    version: 1,
    task: "CONFLICT_PARTIES",
    description: "Extract party names from an enquiry for a deterministic conflict search (extraction only).",
    body: CONFLICT_PARTIES_BODY,
    inputSchema: ConflictPartiesInput,
    outputSchema: ConflictPartiesOutput,
    executable: true,
    defaultModel: "balanced-private",
  },
  {
    key: "matter_questions_v1",
    version: 1,
    task: "MATTER_QUESTION",
    description: "Answer a question strictly from authorised, retrieved matter context.",
    body: MATTER_QUESTIONS_BODY,
    inputSchema: MatterQuestionInput,
    outputSchema: MatterQuestionOutput,
    executable: true,
    defaultModel: "balanced-private",
  },
];

const BY_KEY = new Map(REGISTRY.map((p) => [p.key, p]));

export function getPrompt(key: string): PromptDefinition | null {
  return BY_KEY.get(key) ?? null;
}

export function listPrompts(): readonly PromptDefinition[] {
  return REGISTRY;
}

/** Public, non-secret view of the registry for the Governance Centre. */
export function listPromptSummaries(): ReadonlyArray<{
  key: string;
  version: number;
  task: AiTask;
  description: string;
  executable: boolean;
}> {
  return REGISTRY.map((p) => ({
    key: p.key,
    version: p.version,
    task: p.task,
    description: p.description,
    executable: p.executable,
  }));
}
