# Private Matter AI — Target Architecture

## Pipeline

Every AI run follows one governed path. No step may be skipped.

```
authenticated request
  -> TenantContext (trusted firm + user + role, server-derived only)
  -> kill switch check
  -> feature flag (private_matter_ai parent, then capability child)
  -> prompt resolution (versioned, executable gate)
  -> input schema validation
  -> policy engine (RBAC + risk class + approved-model check)
  -> context budget + cross-firm guard
  -> AiRun record (RUNNING)
  -> model gateway (approved model -> provider adapter, timeout, cancellation)
  -> output schema validation
  -> citation scope validation (every citation in authorised context)
  -> AiArtifact + AiCitation + AiUsage (single transaction)
  -> audit event (no prompt, no content)
  -> DTO with provenance (no storage keys, no secrets)
  -> human review
  -> (later) ordinary application service performs any accepted action
```

## Modules (`src/lib/ai/`)

| File | Responsibility |
| --- | --- |
| `contracts.ts` | Types for tasks, risk, citations, context, requests/responses, policy decisions. |
| `domain-error.ts` / `result.ts` | Stable machine-readable errors and explicit success/failure flow. |
| `model-catalogue.ts` | Approved logical models, kill switch, provider-configured check. |
| `model-gateway.ts` | Provider-neutral gateway + deterministic fake provider. Enforces model approval, timeout, sanitised errors. |
| `anthropic-provider.ts` | Anthropic adapter behind the gateway contract (registered; wired in a later milestone). |
| `gateway-factory.ts` | Assembles the default gateway (fake provider in 3A). |
| `policy-engine.ts` | Task -> risk class, roles, limits, retention, review requirement (repo `Role`). |
| `prompt-registry.ts` | Versioned prompts + zod input/output schemas. Executable gate. |
| `citation-validator.ts` | Rejects any citation outside authorised context. |
| `run-service.ts` | Orchestrates the whole pipeline over an injectable `AiStore`. |
| `prisma-ai-store.ts` | Prisma-backed store — writes ONLY `ai_*` tables. |
| `matter-context.ts` | Builds firm-scoped, metadata-only context (no RAG in 3A). |
| `governance.ts` / `launchpad.ts` | Read-only governance view and Launchpad state. |
| `evaluation/` | Evaluators + fictional fixtures. |

## Boundaries

- The domain never imports a provider SDK; only the gateway does.
- Route handlers are thin: authenticate, build TenantContext, check flag/role, delegate.
- Prisma stays inside `prisma-ai-store.ts` and read services; not in components.
- The model can only write to `ai_*` tables via the store. It has no path to domain tables.

## Data model (additive)

`ai_sessions`, `ai_prompt_templates`, `ai_model_policies`, `ai_runs`, `ai_artifacts`, `ai_citations`, `ai_usage`, `ai_incidents`. Every tenant-owned row carries `firm_id` with a firm-leading index. No provider secrets and no full document body are stored.

## Provider posture in 3A

The default gateway executes against a deterministic fake provider that only cites sources present in the authorised context. No live model call happens while capability flags are OFF. The Anthropic adapter exists behind the gateway contract, ready for a later milestone.
