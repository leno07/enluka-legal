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

const CLIENT_UPDATE_DRAFT_OUTPUT = z.object({
  draft: z.string(),
  assumptions: z.array(z.string()),
  citations: z.array(z.object({ documentId: z.string(), documentVersionId: z.string(), locator: z.string() })),
});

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
    body: "Registered in Milestone 3A; execution arrives with document indexing.",
    inputSchema: z.object({ documentId: z.string(), documentVersionId: z.string() }),
    outputSchema: DOCUMENT_SUMMARY_OUTPUT,
    executable: false,
    defaultModel: "balanced-private",
  },
  {
    key: "client_update_draft_v1",
    version: 1,
    task: "CLIENT_UPDATE_DRAFT",
    description: "Draft a client update for human review. Registered only.",
    body: "Registered in Milestone 3A; execution requires senior review workflow.",
    inputSchema: z.object({ matterId: z.string() }),
    outputSchema: CLIENT_UPDATE_DRAFT_OUTPUT,
    executable: false,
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
