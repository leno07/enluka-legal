/**
 * Provider-neutral legal-research contracts (Milestone 3P, s.5).
 *
 * Decouple the research domain from any particular legal-content provider. A
 * provider implements {@link LegalResearchProvider}; the domain depends only on
 * this interface. No provider credentials, no bulk licensed content and no
 * confidential matter data live in these types. Providers declare their
 * capabilities so the workspace only offers what a source (and the user's
 * entitlement) actually permits. Nothing here presumes an undocumented API.
 */

export type ResearchJurisdiction = "EW" | "UK" | "SCOTLAND" | "NI" | "EU" | "OTHER";

export type AuthorityType = "CASE" | "LEGISLATION" | "COMMENTARY" | "PRACTICE_NOTE" | "OTHER";

/** How much of an authority's text the current access permits. */
export type FullTextAccessState =
  | "METADATA_ONLY"
  | "DEEP_LINK_ONLY"
  | "EXCERPT_PERMITTED"
  | "FULL_TEXT_LICENSED"
  | "UNAVAILABLE";

/** Citation-treatment states (s.15). */
export type CitationTreatmentState =
  | "VERIFIED_BY_LICENSED_PROVIDER"
  | "PRIMARY_SOURCE_LOCATED"
  | "REQUIRES_MANUAL_CHECK"
  | "TREATMENT_UNAVAILABLE"
  | "SUPERSEDED_OR_NEGATIVE_TREATMENT"
  | "NOT_ASSESSED"
  | "INVALID_OR_UNRESOLVED";

export interface LegalResearchProviderCapabilities {
  search: boolean;
  metadataRetrieval: boolean;
  fullTextRetrieval: boolean;
  caseLaw: boolean;
  legislation: boolean;
  commentary: boolean;
  citator: boolean;
  currentAwareness: boolean;
  deepLinking: boolean;
  localIndexing: boolean;
  aiAnalysis: boolean;
  /** Maximum words that may be quoted from an authority, or null if not permitted. */
  quotationWordLimit: number | null;
  requiresUserEntitlement: boolean;
  requiresFirmEntitlement: boolean;
}

/** A normalised legal authority. Carries provenance, never bulk licensed content. */
export interface LegalAuthority {
  providerKey: string;
  /** The provider's own authority identifier. */
  authorityId: string;
  title: string;
  neutralCitation: string | null;
  officialCitation: string | null;
  court: string | null;
  jurisdiction: ResearchJurisdiction;
  authorityType: AuthorityType;
  decisionDate: string | null;
  publicationDate: string | null;
  sourceUrl: string | null;
  deepLinkRef: string | null;
  retrievedAt: string;
  fullTextAccess: FullTextAccessState;
  /** A controlled excerpt only, within the provider's quotation limit. */
  excerpt: string | null;
  attribution: string;
  providerPolicyVersion: string;
}

export interface CitationTreatment {
  citation: string;
  state: CitationTreatmentState;
  providerKey: string;
  /** Provider treatment provenance (e.g. citator reference), never invented. */
  provenance: string | null;
}

export interface LegalResearchSearchRequest {
  queryText: string;
  jurisdiction?: ResearchJurisdiction;
  court?: string;
  authorityType?: AuthorityType;
  neutralCitation?: string;
  legislationRef?: string;
  practiceArea?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
}

/** Which providers a firm/user is entitled to, resolved server-side. */
export interface ProviderEntitlementSet {
  firmEntitlements: readonly string[];
  userEntitlements: readonly string[];
}

/** The trusted research context. Derived from auth + matter access, never the browser. */
export interface LegalResearchContext {
  firmId: string;
  userId: string;
  role: string;
  matterId: string | null;
  entitlements: ProviderEntitlementSet;
}

export interface LegalResearchSearchResult {
  providerKey: string;
  total: number;
  authorities: readonly LegalAuthority[];
  truncated: boolean;
  /** A standing notice that results are never claimed exhaustive (s.13). */
  notExhaustiveNotice: string;
}

export const NOT_EXHAUSTIVE_NOTICE =
  "These results are not exhaustive. Verify coverage and treatment before relying on any authority.";

export interface LegalResearchProvider {
  readonly providerKey: string;
  readonly providerDisplayName: string;
  capabilities(): LegalResearchProviderCapabilities;
  search(request: LegalResearchSearchRequest, context: LegalResearchContext): Promise<LegalResearchSearchResult>;
  getAuthority(authorityId: string, context: LegalResearchContext): Promise<LegalAuthority>;
  getCitationTreatment?(citation: string, context: LegalResearchContext): Promise<CitationTreatment>;
  buildDeepLink?(authorityId: string, context: LegalResearchContext): Promise<string>;
}

export class ProviderUnavailableError extends Error {
  readonly providerKey: string;
  readonly code: "NOT_ENTITLED" | "NOT_APPROVED" | "PREREQUISITES_MISSING" | "OUTAGE";
  constructor(providerKey: string, code: ProviderUnavailableError["code"], message: string) {
    super(message);
    this.name = "ProviderUnavailableError";
    this.providerKey = providerKey;
    this.code = code;
  }
}
