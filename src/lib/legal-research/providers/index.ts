import {
  NOT_EXHAUSTIVE_NOTICE,
  ProviderUnavailableError,
  type LegalAuthority,
  type LegalResearchProvider,
  type LegalResearchProviderCapabilities,
  type LegalResearchSearchRequest,
  type LegalResearchSearchResult,
} from "../contracts";
import { PROVIDER_POLICY_VERSION } from "../policies";

/**
 * Legal-research providers (Milestone 3P, s.9-12).
 *
 * Only a deterministic FIXTURE provider (Find Case Law) and a BAILII link-out
 * provider are usable in 3P; the commercial providers (Lexis+ UK, Westlaw UK) are
 * unavailable-state adapters that declare their capabilities but perform no live
 * calls. Nothing scrapes any public interface, invents endpoints, or builds a bulk
 * external index. Fixture authorities are clearly FICTIONAL.
 */

const FIXTURE_AUTHORITIES: readonly LegalAuthority[] = [
  {
    providerKey: "find-case-law",
    authorityId: "fcl-fixture-1",
    title: "Fictional Holdings Ltd v Example Trustees (fixture)",
    neutralCitation: "[2021] EWHC 9001 (Ch)",
    officialCitation: null,
    court: "High Court (Chancery Division)",
    jurisdiction: "EW",
    authorityType: "CASE",
    decisionDate: "2021-06-15",
    publicationDate: "2021-06-16",
    sourceUrl: "https://caselaw.example/id/ewhc/ch/2021/9001",
    deepLinkRef: "ewhc/ch/2021/9001",
    retrievedAt: "2026-07-30T00:00:00.000Z",
    fullTextAccess: "DEEP_LINK_ONLY",
    excerpt: null,
    attribution: "Fixture — not a real judgment",
    providerPolicyVersion: PROVIDER_POLICY_VERSION,
  },
  {
    providerKey: "find-case-law",
    authorityId: "fcl-fixture-2",
    title: "Sample v Illustration Council (fixture)",
    neutralCitation: "[2022] EWCA Civ 9002",
    officialCitation: null,
    court: "Court of Appeal (Civil Division)",
    jurisdiction: "EW",
    authorityType: "CASE",
    decisionDate: "2022-02-10",
    publicationDate: "2022-02-11",
    sourceUrl: "https://caselaw.example/id/ewca/civ/2022/9002",
    deepLinkRef: "ewca/civ/2022/9002",
    retrievedAt: "2026-07-30T00:00:00.000Z",
    fullTextAccess: "DEEP_LINK_ONLY",
    excerpt: null,
    attribution: "Fixture — not a real judgment",
    providerPolicyVersion: PROVIDER_POLICY_VERSION,
  },
];

/**
 * Find Case Law provider — DETERMINISTIC FIXTURE. Conservative capabilities: no
 * full-text storage, no local indexing, no AI analysis (computational-analysis
 * licensing is a prerequisite), deep links only. Public source: no entitlement
 * required. A live route is enabled only under confirmed official terms behind the
 * find_case_law_integration flag; this fixture does not fetch anything.
 */
export class FindCaseLawFixtureProvider implements LegalResearchProvider {
  readonly providerKey = "find-case-law";
  readonly providerDisplayName = "Find Case Law (fixture)";

  capabilities(): LegalResearchProviderCapabilities {
    return {
      search: true,
      metadataRetrieval: true,
      fullTextRetrieval: false,
      caseLaw: true,
      legislation: false,
      commentary: false,
      citator: false,
      currentAwareness: false,
      deepLinking: true,
      localIndexing: false,
      aiAnalysis: false,
      quotationWordLimit: 0,
      requiresUserEntitlement: false,
      requiresFirmEntitlement: false,
    };
  }

  async search(request: LegalResearchSearchRequest): Promise<LegalResearchSearchResult> {
    const q = request.queryText.trim().toLowerCase();
    const matches = FIXTURE_AUTHORITIES.filter((a) => {
      if (request.neutralCitation) return a.neutralCitation?.toLowerCase() === request.neutralCitation.trim().toLowerCase();
      if (request.jurisdiction && a.jurisdiction !== request.jurisdiction) return false;
      if (request.authorityType && a.authorityType !== request.authorityType) return false;
      if (!q) return true;
      return a.title.toLowerCase().includes(q) || (a.neutralCitation ?? "").toLowerCase().includes(q);
    });
    return { providerKey: this.providerKey, total: matches.length, authorities: matches, truncated: false, notExhaustiveNotice: NOT_EXHAUSTIVE_NOTICE };
  }

  async getAuthority(authorityId: string): Promise<LegalAuthority> {
    const found = FIXTURE_AUTHORITIES.find((a) => a.authorityId === authorityId);
    if (!found) throw new ProviderUnavailableError(this.providerKey, "OUTAGE", "Authority not found in fixture.");
    return found;
  }

  async buildDeepLink(authorityId: string): Promise<string> {
    const found = FIXTURE_AUTHORITIES.find((a) => a.authorityId === authorityId);
    return found?.sourceUrl ?? "https://caselaw.example/";
  }
}

/**
 * BAILII — controlled LINK-OUT mode only (s.12). No search API, no local index, no
 * bulk download, no scraping, no bulk content to AI. It builds a stable deep link
 * for a citation and returns no searchable content.
 */
export class BailiiLinkOutProvider implements LegalResearchProvider {
  readonly providerKey = "bailii";
  readonly providerDisplayName = "BAILII (link-out)";

  capabilities(): LegalResearchProviderCapabilities {
    return {
      search: false,
      metadataRetrieval: false,
      fullTextRetrieval: false,
      caseLaw: true,
      legislation: true,
      commentary: false,
      citator: false,
      currentAwareness: false,
      deepLinking: true,
      localIndexing: false,
      aiAnalysis: false,
      quotationWordLimit: null,
      requiresUserEntitlement: false,
      requiresFirmEntitlement: false,
    };
  }

  async search(): Promise<LegalResearchSearchResult> {
    // Link-out only: BAILII is not searched or indexed here.
    return { providerKey: this.providerKey, total: 0, authorities: [], truncated: false, notExhaustiveNotice: "BAILII is available as a link-out only. Use its website to search." };
  }

  async getAuthority(): Promise<LegalAuthority> {
    throw new ProviderUnavailableError(this.providerKey, "NOT_APPROVED", "BAILII content is not retrieved; use the link-out.");
  }

  async buildDeepLink(authorityId: string): Promise<string> {
    // A stable, attributed link-out. No scraping or bulk access.
    const safe = encodeURIComponent(authorityId);
    return `https://www.bailii.org/cgi-bin/find_by_citation.cgi?citation=${safe}`;
  }
}

/** Base for a commercial provider whose live access is not yet approved. */
abstract class UnavailableCommercialProvider implements LegalResearchProvider {
  abstract readonly providerKey: string;
  abstract readonly providerDisplayName: string;
  protected abstract declaredCapabilities(): LegalResearchProviderCapabilities;

  capabilities(): LegalResearchProviderCapabilities {
    return this.declaredCapabilities();
  }

  async search(): Promise<LegalResearchSearchResult> {
    throw new ProviderUnavailableError(this.providerKey, "PREREQUISITES_MISSING", `${this.providerDisplayName} live access is not approved. See the integration assessment.`);
  }

  async getAuthority(): Promise<LegalAuthority> {
    throw new ProviderUnavailableError(this.providerKey, "PREREQUISITES_MISSING", `${this.providerDisplayName} live access is not approved.`);
  }
}

/**
 * Lexis+ UK — unavailable-state adapter (s.10). Declares capabilities and supports
 * an approved deep link where full-content retrieval is not licensed, but performs
 * no live search. Stays behind lexis_uk_integration (OFF) until every commercial
 * and technical prerequisite exists.
 */
export class LexisUkAdapter extends UnavailableCommercialProvider {
  readonly providerKey = "lexis-uk";
  readonly providerDisplayName = "Lexis+ UK";
  protected declaredCapabilities(): LegalResearchProviderCapabilities {
    return {
      search: true, metadataRetrieval: true, fullTextRetrieval: true, caseLaw: true, legislation: true,
      commentary: true, citator: true, currentAwareness: true, deepLinking: true, localIndexing: false,
      aiAnalysis: false, quotationWordLimit: 100, requiresUserEntitlement: true, requiresFirmEntitlement: true,
    };
  }
  async buildDeepLink(authorityId: string): Promise<string> {
    return `https://plus.lexis.com/uk/document/${encodeURIComponent(authorityId)}`;
  }
}

/**
 * Westlaw UK — unavailable-state adapter (s.11). Declares capabilities and supports
 * a deep link where API access is unavailable, but performs no live search. Stays
 * behind westlaw_uk_integration (OFF) until approved terms exist.
 */
export class WestlawUkAdapter extends UnavailableCommercialProvider {
  readonly providerKey = "westlaw-uk";
  readonly providerDisplayName = "Westlaw UK";
  protected declaredCapabilities(): LegalResearchProviderCapabilities {
    return {
      search: true, metadataRetrieval: true, fullTextRetrieval: true, caseLaw: true, legislation: true,
      commentary: true, citator: true, currentAwareness: true, deepLinking: true, localIndexing: false,
      aiAnalysis: false, quotationWordLimit: 100, requiresUserEntitlement: true, requiresFirmEntitlement: true,
    };
  }
  async buildDeepLink(authorityId: string): Promise<string> {
    return `https://uk.westlaw.com/Document/${encodeURIComponent(authorityId)}`;
  }
}

/** The providers registered in 3P (fixtures + link-out + unavailable commercials). */
export function registeredProviders(): LegalResearchProvider[] {
  return [new FindCaseLawFixtureProvider(), new BailiiLinkOutProvider(), new LexisUkAdapter(), new WestlawUkAdapter()];
}
