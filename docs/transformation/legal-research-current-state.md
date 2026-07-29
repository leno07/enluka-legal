# Legal Research — Current-State Assessment (Milestone 3P, s.2)

Assessed on branch `feature/enluka-legal-research-3p` at the 3O head `abdaa0d`.
Records only what the repository actually contains.

## Summary

There is **no legal-research capability today**. There is no concept of an external
legal authority, no citator, no provider integration, no research memo and no
research workspace. What exists is a governed AI foundation whose citations point
only at INTERNAL document versions — not external law.

## Existing, relevant building blocks

| Capability | Where | Relevance to 3P |
| --- | --- | --- |
| AI grounding / citations | `src/lib/ai/contracts.ts` (`SourceCitation`), `citation-validator.ts` | Citations are keyed to `documentId:documentVersionId:locator` — INTERNAL documents only. Any citation outside the authorised context rejects the run. No external-authority citation model. |
| Prompt registry | `src/lib/ai/prompt-registry.ts` | Named, versioned prompts (matter summary/questions, document analysis, deadline, conflict, client update, billing). No research prompt. |
| Model gateway | `src/lib/ai/gateway-factory.ts`, `model-gateway.ts` | Provider-neutral; fake by default; live requires explicit opt-in + key. Reusable for research memos. |
| Tenant + matter access | `src/lib/tenant-context.ts`, `permissions.ts`, workspace capability model (3M) | Firm-scoped context and RBAC; the persona capability model already excludes System Administrators from confidential matter content. |
| Audit | `src/lib/audit.ts` | Generic `AuditAction` enum (CREATE/UPDATE/ESCALATE/…) reusable for research events without an enum change. |
| Feature flags | `src/lib/feature-flags.ts` | Typed, default-OFF, multi-parent gating; client-safe allow-list. Reusable for research flags. |
| Matter notes / documents | `MatterNote`, `Document`, `DocumentVersion` | Research can attach to matters via scalar references, following the 3J/3N pattern (no cross-model Prisma relations). |
| Review states | AI review pipeline (3C) | `REVIEW_REQUIRED / APPROVED / REJECTED` pattern reusable for memo and citation review. |

## What is absent (to be built or blocked)

- Any external legal-authority model, neutral-citation field, or source-provenance
  for external law.
- Any legal-research provider, entitlement register, or licence controls.
- Any citator / citation-treatment concept.
- Any research query, run, memo, saved item, or research-request workflow.
- Any research workspace, navigation, or matter-research integration.
- Any provider/copyright/quotation policy.

## Provider entitlements and licence controls

None exist. There is no provider register, no entitlement model, and no licence
policy. 3P introduces these as governance primitives; it connects NO commercial
provider (Lexis+/Westlaw) and does not scrape any public interface.

## Risks the design must address

- **Copyright**: storing licensed full text without permission; excessive quotation.
- **Client confidentiality**: sending matter data to external providers.
- **Entitlement**: showing a user sources they are not licensed to access.
- **Citation integrity**: presenting invented authorities or an unsupported "good
  law" badge.
- **Tenant isolation / matter access**: research leaking across firms or matters.
- **Prompt injection**: external legal content carrying instructions to the model.
