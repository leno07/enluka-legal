import type { TenantContext } from "@/lib/tenant-context";
import { aiError, type AiError } from "./domain-error";
import { failure, success, type Result } from "./result";
import type { AiContextChunk, AiReviewState, AiRiskLevel, AiTask, SourceCitation } from "./contracts";
import { evaluateAiPolicy } from "./policy-engine";
import { getPrompt } from "./prompt-registry";
import { validateCitations } from "./citation-validator";
import { screenGeneratedContent } from "./content-safety";
import type { ModelGateway } from "./model-gateway";
import { isAiKillSwitchEngaged } from "./model-catalogue";

/**
 * Governed AI run pipeline (Milestone 3A):
 *
 *   kill switch → feature flag → prompt (executable) → input schema → policy
 *   (RBAC + risk) → context budget → run record → model gateway → output schema
 *   → citation scope → artifact + citations + usage → audit → DTO.
 *
 * The model NEVER writes to domain tables. Every persistence call in this service
 * targets ai_* governance tables only. Failures record a sanitised incident.
 */

const AI_RUN_TIMEOUT_MS = 30_000;

export interface AiStore {
  createRun(input: {
    firmId: string;
    userId: string;
    sessionId?: string;
    matterId?: string;
    task: AiTask;
    risk: AiRiskLevel;
    reviewState: AiReviewState;
    promptKey: string;
    promptVersion: number;
    modelKey: string;
  }): Promise<{ id: string }>;
  completeRun(input: {
    runId: string;
    firmId: string;
    task: AiTask;
    provider: string;
    model: string;
    reviewState: AiReviewState;
    content: unknown;
    citations: readonly SourceCitation[];
    inputTokens: number;
    outputTokens: number;
    latencyMs: number;
  }): Promise<{ artifactId: string }>;
  failRun(input: { runId: string; category: string }): Promise<void>;
  recordIncident(input: {
    firmId: string;
    runId?: string;
    type:
      | "POLICY_DENIED"
      | "CITATION_REJECTED"
      | "SCHEMA_INVALID"
      | "PROVIDER_FAILURE"
      | "BUDGET_EXCEEDED"
      | "LEAKAGE_SUSPECTED"
      | "KILL_SWITCH";
    severity: "LOW" | "MEDIUM" | "HIGH";
    detail: string;
  }): Promise<void>;
}

export interface AiRunDeps {
  gateway: ModelGateway;
  store: AiStore;
  /** Resolve whether the parent Private Matter AI flag is on for this tenant. */
  isPrivateMatterAiEnabled: (ctx: { firmId: string; userId: string; role: string }) => boolean;
  /** Optional audit sink (firm-scoped). Never receives prompt or content. */
  audit?: (e: { firmId: string; userId: string; event: string; runId: string; task: AiTask }) => Promise<void>;
  /** Injectable for tests. */
  killSwitch?: () => boolean;
}

export type RunAiInput = Readonly<{
  tenant: TenantContext;
  task: AiTask;
  promptKey: string;
  requestedModel?: string;
  input: unknown;
  context: readonly AiContextChunk[];
  matterId?: string;
  sessionId?: string;
}>;

export type RunAiOutput = Readonly<{
  runId: string;
  artifactId: string;
  reviewState: AiReviewState;
  risk: AiRiskLevel;
  output: unknown;
  citations: readonly SourceCitation[];
  provenance: {
    promptKey: string;
    promptVersion: number;
    modelKey: string;
    provider: string;
    model: string;
    generatedAt: string;
  };
}>;

export async function runAi(
  deps: AiRunDeps,
  request: RunAiInput,
): Promise<Result<RunAiOutput, AiError>> {
  const { tenant } = request;
  const killSwitch = deps.killSwitch ?? isAiKillSwitchEngaged;

  // 1. Kill switch — refuses everything, records an incident.
  if (killSwitch()) {
    await deps.store.recordIncident({
      firmId: tenant.firmId,
      type: "KILL_SWITCH",
      severity: "HIGH",
      detail: "AI run refused while the emergency kill switch is engaged.",
    });
    return failure(aiError("KILL_SWITCH", "AI is temporarily disabled by an administrator."));
  }

  // 2. Feature flag (parent). Capability flags are checked at the route.
  if (!deps.isPrivateMatterAiEnabled(tenant)) {
    return failure(aiError("FEATURE_DISABLED", "Private Matter AI is not enabled for your firm."));
  }

  // 3. Prompt resolution + executable gate.
  const prompt = getPrompt(request.promptKey);
  if (!prompt || prompt.task !== request.task) {
    return failure(aiError("INVALID_INPUT", "The requested AI prompt is unavailable."));
  }
  if (!prompt.executable) {
    return failure(aiError("FEATURE_DISABLED", "This AI capability is registered but not yet enabled."));
  }

  // 4. Input schema.
  const parsedInput = prompt.inputSchema.safeParse(request.input);
  if (!parsedInput.success) {
    return failure(aiError("INVALID_INPUT", "The AI request input is invalid."));
  }

  // 5. Policy (RBAC + risk classification + model approval).
  const modelKey = request.requestedModel ?? prompt.defaultModel;
  const policy = evaluateAiPolicy({ task: request.task, role: tenant.role, requestedModel: modelKey });
  if (!policy.allowed) {
    await deps.store.recordIncident({
      firmId: tenant.firmId,
      type: "POLICY_DENIED",
      severity: "LOW",
      detail: policy.reason,
    });
    return failure(aiError("POLICY_DENIED", policy.reason));
  }

  // 6. Context budget (character bound before any provider cost).
  const contextCharacters = request.context.reduce((total, c) => total + c.text.length, 0);
  if (contextCharacters > policy.maximumContextCharacters) {
    await deps.store.recordIncident({
      firmId: tenant.firmId,
      type: "BUDGET_EXCEEDED",
      severity: "LOW",
      detail: "AI context exceeded the policy character budget.",
    });
    return failure(aiError("BUDGET_EXCEEDED", "The AI request context is too large."));
  }

  // Cross-firm guard: context must belong to the caller's firm.
  const foreignChunk = request.context.find((c) => c.firmId !== tenant.firmId);
  if (foreignChunk) {
    await deps.store.recordIncident({
      firmId: tenant.firmId,
      type: "CITATION_REJECTED",
      severity: "HIGH",
      detail: "AI context contained a chunk from another firm and was refused.",
    });
    return failure(aiError("FORBIDDEN", "The AI context is not within your firm's scope."));
  }

  // 7. Run record.
  const run = await deps.store.createRun({
    firmId: tenant.firmId,
    userId: tenant.userId,
    sessionId: request.sessionId,
    matterId: request.matterId,
    task: request.task,
    risk: policy.risk,
    reviewState: policy.humanReview,
    promptKey: prompt.key,
    promptVersion: prompt.version,
    modelKey,
  });

  // 8. Model gateway.
  const gatewayResult = await deps.gateway.invoke({
    task: request.task,
    promptKey: prompt.key,
    promptVersion: prompt.version,
    modelKey,
    tenant,
    input: parsedInput.data,
    context: request.context,
    maxOutputTokens: policy.maximumOutputTokens,
    timeoutMs: AI_RUN_TIMEOUT_MS,
  });
  if (!gatewayResult.ok) {
    await deps.store.failRun({ runId: run.id, category: gatewayResult.error.details?.category ?? gatewayResult.error.code });
    await deps.store.recordIncident({
      firmId: tenant.firmId,
      runId: run.id,
      type: "PROVIDER_FAILURE",
      severity: "MEDIUM",
      detail: `Provider failure (${gatewayResult.error.details?.category ?? "UNKNOWN"}).`,
    });
    return gatewayResult;
  }

  // 9. Output schema.
  const parsedOutput = prompt.outputSchema.safeParse(gatewayResult.value.output);
  if (!parsedOutput.success) {
    await deps.store.failRun({ runId: run.id, category: "SCHEMA_INVALID" });
    await deps.store.recordIncident({
      firmId: tenant.firmId,
      runId: run.id,
      type: "SCHEMA_INVALID",
      severity: "MEDIUM",
      detail: "AI output did not match the required schema.",
    });
    return failure(aiError("INVALID_OUTPUT", "The AI response did not match the required format."));
  }

  // 10. Content safety — reject generated prose that claims a prohibited action
  // or leaks a secret-shaped token (defence in depth; the model already cannot act).
  const screen = screenGeneratedContent(parsedOutput.data);
  if (!screen.safe) {
    await deps.store.failRun({ runId: run.id, category: "CONTENT_UNSAFE" });
    await deps.store.recordIncident({
      firmId: tenant.firmId,
      runId: run.id,
      type: "LEAKAGE_SUSPECTED",
      severity: "HIGH",
      detail: `AI output rejected by content safety: ${screen.reason}.`,
    });
    return failure(aiError("INVALID_OUTPUT", "The AI response failed a content-safety check."));
  }

  // 11. Citation scope — every cited source must be in authorised context.
  const claimedCitations = extractCitations(parsedOutput.data);
  const citationResult = validateCitations(claimedCitations, request.context);
  if (!citationResult.ok) {
    await deps.store.failRun({ runId: run.id, category: "CITATION_REJECTED" });
    await deps.store.recordIncident({
      firmId: tenant.firmId,
      runId: run.id,
      type: "CITATION_REJECTED",
      severity: "HIGH",
      detail: "AI cited a source outside the authorised scope.",
    });
    return citationResult;
  }

  // 11. Persist artifact + citations + usage; complete the run.
  const completed = await deps.store.completeRun({
    runId: run.id,
    firmId: tenant.firmId,
    task: request.task,
    provider: gatewayResult.value.provider,
    model: gatewayResult.value.model,
    reviewState: policy.humanReview,
    content: parsedOutput.data,
    citations: citationResult.value.valid,
    inputTokens: gatewayResult.value.inputTokens,
    outputTokens: gatewayResult.value.outputTokens,
    latencyMs: gatewayResult.value.latencyMs,
  });

  // 12. Audit (never carries prompt or content).
  await deps.audit?.({
    firmId: tenant.firmId,
    userId: tenant.userId,
    event: policy.auditEvent,
    runId: run.id,
    task: request.task,
  });

  // 13. DTO — no storage keys, no provider secrets, provenance attached.
  return success({
    runId: run.id,
    artifactId: completed.artifactId,
    reviewState: policy.humanReview,
    risk: policy.risk,
    output: parsedOutput.data,
    citations: citationResult.value.valid,
    provenance: {
      promptKey: prompt.key,
      promptVersion: prompt.version,
      modelKey,
      provider: gatewayResult.value.provider,
      model: gatewayResult.value.model,
      generatedAt: new Date().toISOString(),
    },
  });
}

function extractCitations(output: unknown): readonly SourceCitation[] {
  if (output && typeof output === "object" && "citations" in output) {
    const raw = (output as { citations: unknown }).citations;
    if (Array.isArray(raw)) return raw as SourceCitation[];
  }
  return [];
}
