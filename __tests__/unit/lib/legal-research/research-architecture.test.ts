import { describe, it, expect } from "vitest";
import {
  FindCaseLawFixtureProvider,
  BailiiLinkOutProvider,
  LexisUkAdapter,
  WestlawUkAdapter,
  registeredProviders,
} from "@/lib/legal-research/providers";
import { ProviderUnavailableError, type LegalResearchContext, type LegalResearchProvider } from "@/lib/legal-research/contracts";
import {
  evaluateProviderEntitlement,
  resolveUsableProviders,
  canUseResearch,
  canApproveResearchMemo,
} from "@/lib/legal-research/entitlements";
import {
  enforceQuotation,
  mayStoreFullText,
  preferredRepresentation,
  PROVIDER_POLICY_VERSION,
} from "@/lib/legal-research/policies";
import {
  isValidNeutralCitationFormat,
  assessCitation,
  mayClaimGoodLaw,
  findConflictingDuplicates,
} from "@/lib/legal-research/citations";
import { runResearchSearch } from "@/lib/legal-research/research-service";
import { canTransition, isTerminal } from "@/lib/legal-research/requests";
import { validateMemoCitations, scanMemoLanguage, evaluateMemoApproval } from "@/lib/legal-research/memos";
import { buildWorkspaceContext } from "@/lib/workspaces/workspace-context";

const solicitorWs = buildWorkspaceContext({ firmId: "f", userId: "u", role: "SOLICITOR" });
const adminWs = buildWorkspaceContext({ firmId: "f", userId: "u", role: "ADMIN" });
const paralegalWs = buildWorkspaceContext({ firmId: "f", userId: "u", role: "PARALEGAL" });

const ctx = (over: Partial<LegalResearchContext> = {}): LegalResearchContext => ({
  firmId: "f",
  userId: "u",
  role: "SOLICITOR",
  matterId: "m1",
  entitlements: { firmEntitlements: [], userEntitlements: [] },
  ...over,
});

describe("provider capability matrix", () => {
  it("Find Case Law fixture is public, search-capable, no AI/index/full-text", () => {
    const caps = new FindCaseLawFixtureProvider().capabilities();
    expect(caps.search).toBe(true);
    expect(caps.aiAnalysis).toBe(false);
    expect(caps.localIndexing).toBe(false);
    expect(caps.fullTextRetrieval).toBe(false);
    expect(caps.requiresFirmEntitlement).toBe(false);
  });

  it("commercial providers require firm AND user entitlement", () => {
    for (const p of [new LexisUkAdapter(), new WestlawUkAdapter()]) {
      const caps = p.capabilities();
      expect(caps.requiresFirmEntitlement).toBe(true);
      expect(caps.requiresUserEntitlement).toBe(true);
    }
  });
});

describe("provider entitlement (flag never creates entitlement)", () => {
  it("blocks a commercial provider without firm/user entitlement", () => {
    const caps = new LexisUkAdapter().capabilities();
    expect(evaluateProviderEntitlement("lexis-uk", caps, ctx()).usable).toBe(false);
    const entitled = ctx({ entitlements: { firmEntitlements: ["lexis-uk"], userEntitlements: ["lexis-uk"] } });
    expect(evaluateProviderEntitlement("lexis-uk", caps, entitled).usable).toBe(true);
  });

  it("resolves usable providers for a context", () => {
    const availability = resolveUsableProviders(registeredProviders(), ctx());
    const fcl = availability.find((a) => a.providerKey === "find-case-law")!;
    expect(fcl.usable).toBe(true); // public
    const lexis = availability.find((a) => a.providerKey === "lexis-uk")!;
    expect(lexis.usable).toBe(false); // no entitlement
  });
});

describe("System Administrator restriction (s.16)", () => {
  it("a System Administrator cannot use research (no matter.confidentialContent)", () => {
    expect(canUseResearch(adminWs)).toBe(false);
    expect(canUseResearch(solicitorWs)).toBe(true);
  });

  it("only a senior reviewer may approve a memo", () => {
    expect(canApproveResearchMemo(solicitorWs)).toBe(true);
    expect(canApproveResearchMemo(paralegalWs)).toBe(false);
  });
});

describe("commercial provider unavailable state", () => {
  it("Lexis/Westlaw live search throws PREREQUISITES_MISSING but can still deep-link", async () => {
    const commercial: LegalResearchProvider[] = [new LexisUkAdapter(), new WestlawUkAdapter()];
    for (const p of commercial) {
      await expect(p.search({ queryText: "x" }, ctx())).rejects.toBeInstanceOf(ProviderUnavailableError);
      expect(await p.buildDeepLink!("auth-1", ctx())).toMatch(/^https:\/\//);
    }
  });

  it("BAILII is link-out only: search returns nothing, deep link works", async () => {
    const bailii = new BailiiLinkOutProvider();
    expect(bailii.capabilities().search).toBe(false);
    const result = await bailii.search();
    expect(result.authorities).toHaveLength(0);
    expect(await bailii.buildDeepLink("[2020] UKSC 1")).toContain("bailii.org");
  });
});

describe("copyright / quotation policy", () => {
  it("prefers deep-link/metadata and refuses full-text storage for the fixture", () => {
    const caps = new FindCaseLawFixtureProvider().capabilities();
    expect(mayStoreFullText(caps)).toBe(false);
    expect(preferredRepresentation(caps)).toBe("DEEP_LINK");
  });

  it("enforces a quotation word limit and refuses quotation when none is permitted", () => {
    const commercial = new LexisUkAdapter().capabilities(); // limit 100
    const short = enforceQuotation("one two three", commercial);
    expect(short.truncated).toBe(false);
    const long = enforceQuotation(Array.from({ length: 150 }, (_, i) => `w${i}`).join(" "), commercial);
    expect(long.truncated).toBe(true);
    const fixture = new FindCaseLawFixtureProvider().capabilities(); // limit 0
    expect(enforceQuotation("some text", fixture).allowed).toBe(false);
  });

  it("records a provider policy version", () => {
    expect(PROVIDER_POLICY_VERSION).toMatch(/v\d+$/);
  });
});

describe("citation validation (s.15)", () => {
  it("validates neutral-citation FORMAT (not treatment)", () => {
    expect(isValidNeutralCitationFormat("[2020] UKSC 1")).toBe(true);
    expect(isValidNeutralCitationFormat("[2018] EWHC 456 (Ch)")).toBe(true);
    expect(isValidNeutralCitationFormat("Smith v Jones")).toBe(false);
  });

  it("rejects an unlocated/invented citation", () => {
    const a = assessCitation({ citation: "[2099] UKSC 9999", authorityLocated: false, providerTreatment: null, userEntitledToSource: true, targetJurisdiction: "EW", authorityJurisdiction: null });
    expect(a.state).toBe("INVALID_OR_UNRESOLVED");
  });

  it("refuses a source the user cannot access", () => {
    const a = assessCitation({ citation: "[2020] UKSC 1", authorityLocated: true, providerTreatment: "VERIFIED_BY_LICENSED_PROVIDER", userEntitledToSource: false, targetJurisdiction: "UK", authorityJurisdiction: "UK" });
    expect(a.state).toBe("REQUIRES_MANUAL_CHECK");
  });

  it("never claims good law without licensed verification, and flags jurisdiction mismatch", () => {
    const noTreatment = assessCitation({ citation: "[2020] UKSC 1", authorityLocated: true, providerTreatment: null, userEntitledToSource: true, targetJurisdiction: "EW", authorityJurisdiction: "SCOTLAND" });
    expect(noTreatment.state).toBe("TREATMENT_UNAVAILABLE");
    expect(noTreatment.jurisdictionMismatch).toBe(true);
    expect(mayClaimGoodLaw("TREATMENT_UNAVAILABLE")).toBe(false);
    expect(mayClaimGoodLaw("VERIFIED_BY_LICENSED_PROVIDER")).toBe(true);
  });

  it("flags duplicate citations with conflicting metadata without merging", () => {
    const conflicts = findConflictingDuplicates([
      { citation: "[2020] UKSC 1", court: "UKSC", decisionDate: "2020-01-01", providerKey: "a" },
      { citation: "[2020] UKSC 1", court: "UKSC", decisionDate: "2019-12-31", providerKey: "b" },
    ]);
    expect(conflicts).toHaveLength(1);
  });
});

describe("research orchestration (s.13)", () => {
  it("returns nothing for a System Administrator (fails closed)", async () => {
    const res = await runResearchSearch({ workspace: adminWs, providers: registeredProviders(), request: { queryText: "fictional" }, context: ctx({ role: "ADMIN" }) });
    expect(res.entitled).toBe(false);
    expect(res.perProvider).toHaveLength(0);
  });

  it("keeps results per provider, marks unentitled/unavailable, and never claims exhaustive", async () => {
    const res = await runResearchSearch({ workspace: solicitorWs, providers: registeredProviders(), request: { queryText: "fictional" }, context: ctx() });
    expect(res.entitled).toBe(true);
    const fcl = res.perProvider.find((p) => p.providerKey === "find-case-law")!;
    expect(fcl.available).toBe(true);
    expect(fcl.authorities.length).toBeGreaterThan(0);
    const lexis = res.perProvider.find((p) => p.providerKey === "lexis-uk")!;
    expect(lexis.available).toBe(false); // not entitled
    expect(res.notExhaustiveNotice).toMatch(/not exhaustive/i);
  });
});

describe("research request state machine (s.17)", () => {
  it("permits valid transitions and refuses invalid ones", () => {
    expect(canTransition("REQUESTED", "ASSIGNED")).toBe(true);
    expect(canTransition("REVIEW_REQUIRED", "APPROVED")).toBe(true);
    expect(canTransition("APPROVED", "REQUESTED")).toBe(false);
    expect(isTerminal("COMPLETED")).toBe(true);
    expect(isTerminal("REQUESTED")).toBe(false);
  });
});

describe("AI memo governance (s.14)", () => {
  it("rejects a memo that cites an authority outside the selected set (no invention)", () => {
    const check = validateMemoCitations(["fcl-fixture-1", "invented-99"], ["fcl-fixture-1", "fcl-fixture-2"]);
    expect(check.valid).toBe(false);
    expect(check.unsupportedCitations).toContain("invented-99");
  });

  it("flags exhaustiveness, unsupported good-law and final client advice in prose", () => {
    const scan = scanMemoLanguage("This is an exhaustive review; the case remains good law and you should proceed.", false);
    expect(scan.clean).toBe(false);
    expect(scan.claimsExhaustive).toBe(true);
    expect(scan.claimsGoodLawWithoutEvidence).toBe(true);
    expect(scan.offersFinalClientAdvice).toBe(true);
  });

  it("gates approval on entitlement, supported citations, clean language and a reason", () => {
    const goodCheck = validateMemoCitations(["fcl-fixture-1"], ["fcl-fixture-1"]);
    const cleanScan = scanMemoLanguage("The authorities selected support the proposition, subject to review.", true);
    expect(evaluateMemoApproval({ canApprove: true, citationCheck: goodCheck, languageScan: cleanScan, reason: "reviewed" }).allowed).toBe(true);
    expect(evaluateMemoApproval({ canApprove: false, citationCheck: goodCheck, languageScan: cleanScan, reason: "x" }).code).toBe("NOT_ENTITLED");
    const badCheck = validateMemoCitations(["x"], []);
    expect(evaluateMemoApproval({ canApprove: true, citationCheck: badCheck, languageScan: cleanScan, reason: "x" }).code).toBe("UNSUPPORTED_CITATIONS");
  });
});
