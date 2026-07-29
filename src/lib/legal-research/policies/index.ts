import type { LegalAuthority, LegalResearchProviderCapabilities } from "../contracts";

/**
 * Legal-content copyright and licence policy (Milestone 3P, s.18).
 *
 * Enforces per-provider content rules: quotation limits, full-text storage, local
 * indexing and AI-analysis permission. The platform prefers metadata, provider
 * identifiers, controlled excerpts and approved deep links over storing licensed
 * content. Every research run records the provider policy version used. Pure and
 * testable; fails closed (no permission => the most restrictive representation).
 */

export const PROVIDER_POLICY_VERSION = "legal-research-policy-v1";

export type ContentRepresentation = "METADATA" | "DEEP_LINK" | "EXCERPT" | "FULL_TEXT";

/** The most permissive representation allowed for a provider's capabilities. */
export function preferredRepresentation(capabilities: LegalResearchProviderCapabilities): ContentRepresentation {
  if (capabilities.fullTextRetrieval) return "FULL_TEXT";
  if (capabilities.quotationWordLimit && capabilities.quotationWordLimit > 0) return "EXCERPT";
  if (capabilities.deepLinking) return "DEEP_LINK";
  return "METADATA";
}

/** May licensed full text be stored locally? Only if full-text retrieval is licensed. */
export function mayStoreFullText(capabilities: LegalResearchProviderCapabilities): boolean {
  return capabilities.fullTextRetrieval === true;
}

export function mayLocallyIndex(capabilities: LegalResearchProviderCapabilities): boolean {
  return capabilities.localIndexing === true;
}

export function mayRunAiAnalysis(capabilities: LegalResearchProviderCapabilities): boolean {
  return capabilities.aiAnalysis === true;
}

export interface QuotationResult {
  allowed: boolean;
  truncated: boolean;
  text: string;
  wordLimit: number | null;
}

/**
 * Enforce a provider's quotation word limit. A null limit means quotation is not
 * permitted (empty text). Otherwise the text is truncated to the limit.
 */
export function enforceQuotation(text: string, capabilities: LegalResearchProviderCapabilities): QuotationResult {
  const limit = capabilities.quotationWordLimit;
  if (limit === null || limit <= 0) {
    return { allowed: false, truncated: text.trim().length > 0, text: "", wordLimit: limit };
  }
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= limit) {
    return { allowed: true, truncated: false, text: text.trim(), wordLimit: limit };
  }
  return { allowed: true, truncated: true, text: words.slice(0, limit).join(" ") + " …", wordLimit: limit };
}

/** The attribution string a provider's content must carry. */
export function requiredAttribution(authority: Pick<LegalAuthority, "attribution" | "providerKey">): string {
  return authority.attribution || `Source: ${authority.providerKey}`;
}
