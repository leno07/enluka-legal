import { describe, it, expect } from "vitest";
import {
  FixtureSanctionsSourceAdapter,
  UKSanctionsListFeedAdapter,
} from "@/lib/compliance/sanctions/providers";
import { screenSubject, assessCandidate, MATCHING_RULES_VERSION } from "@/lib/compliance/sanctions/matching";
import {
  deriveSystemScreeningStatus,
  canSystemClearOrConfirm,
  evaluateSanctionsDecision,
  HUMAN_ONLY_STATUSES,
} from "@/lib/compliance/sanctions/policies";
import { buildSanctionsReviewViewModel } from "@/lib/compliance/sanctions/view-models";
import type { SanctionsScreeningInput } from "@/lib/compliance/sanctions/contracts";
import { buildComplianceWorkspaceContext } from "@/lib/compliance/compliance-context";

const officer = buildComplianceWorkspaceContext({ firmId: "f", userId: "u", role: "COLP" })!;

async function loadFixture() {
  const adapter = new FixtureSanctionsSourceAdapter();
  const snapshot = await adapter.fetchLatestSnapshot();
  const validation = await adapter.validateSnapshot(snapshot);
  const entries = await adapter.parseSnapshot(snapshot);
  return { adapter, snapshot, validation, entries };
}

describe("fixture sanctions source adapter", () => {
  it("produces a valid, checksummed snapshot of fictional entries", async () => {
    const { snapshot, validation, entries } = await loadFixture();
    expect(validation.valid).toBe(true);
    expect(validation.importStatus).toBe("VALIDATED");
    expect(snapshot.recordCount).toBe(entries.length);
    expect(snapshot.checksum).toMatch(/^djb2-/);
  });

  it("rejects a checksum mismatch (tamper detection)", async () => {
    const { adapter, snapshot } = await loadFixture();
    const tampered = { ...snapshot, payload: snapshot.payload + " " };
    const validation = await adapter.validateSnapshot(tampered);
    expect(validation.valid).toBe(false);
    expect(validation.errorCategory).toBe("CHECKSUM_MISMATCH");
  });

  it("the UK feed adapter is defined; its live fetch is gated off by default (3O)", async () => {
    const adapter = new UKSanctionsListFeedAdapter();
    expect(adapter.sourceKey).toBe("uk-sanctions-list");
    expect(UKSanctionsListFeedAdapter.SUPPORTED_CONTENT_TYPES).toContain("application/xml");
    // Live fetch is refused because the uk_sanctions_ingestion flag/guard is off.
    await expect(adapter.fetchLatestSnapshot()).rejects.toThrow(/not permitted/i);
  });
});

describe("sanctions matching (evidence, not decision)", () => {
  it("surfaces a name match with matching and contradictory fields, never merging by name", async () => {
    const { entries } = await loadFixture();
    const input: SanctionsScreeningInput = {
      kind: "PERSON",
      fullName: "Ivor Testcase",
      dateOfBirth: "1970-05-01",
      nationality: "Fictionland",
    };
    const results = screenSubject(input, entries);
    // FIX-0001 (matching DOB) and FIX-0003 (same name, contradictory DOB) both surface,
    // kept separate with their own source ids and regimes.
    const ids = results.map((r) => r.sourceUniqueId);
    expect(ids).toContain("FIX-0001");
    expect(ids).toContain("FIX-0003");
    const primary = results.find((r) => r.sourceUniqueId === "FIX-0001")!;
    expect(primary.matchingFields.some((f) => f.field === "dateOfBirth" && f.state === "MATCH")).toBe(true);
    const other = results.find((r) => r.sourceUniqueId === "FIX-0003")!;
    expect(other.contradictoryFields.some((f) => f.field === "dateOfBirth" && f.state === "CONTRADICTION")).toBe(true);
    // Every assessment records the matching-rules version.
    expect(primary.matchingRulesVersion).toBe(MATCHING_RULES_VERSION);
  });

  it("distinguishes missing data from contradictory data", async () => {
    const { entries } = await loadFixture();
    const input: SanctionsScreeningInput = { kind: "PERSON", fullName: "Ivor Testcase" };
    const primary = screenSubject(input, entries).find((r) => r.sourceUniqueId === "FIX-0001")!;
    // No DOB supplied -> MISSING, not CONTRADICTION.
    expect(primary.missingFields.some((f) => f.field === "dateOfBirth")).toBe(true);
    expect(primary.contradictoryFields.some((f) => f.field === "dateOfBirth")).toBe(false);
  });

  it("returns no candidate for an unrelated name (fuzzy similarity is not proof)", async () => {
    const { entries } = await loadFixture();
    const result = assessCandidate({ kind: "PERSON", fullName: "Completely Different Person" }, entries[0]);
    expect(result).toBeNull();
  });

  it("matches an organisation by registration number", async () => {
    const { entries } = await loadFixture();
    const input: SanctionsScreeningInput = { kind: "ORGANISATION", fullName: "Unrelated Name", organisationRegistrationNumber: "FIC12345" };
    const results = screenSubject(input, entries);
    expect(results.some((r) => r.sourceUniqueId === "FIX-0002")).toBe(true);
  });
});

describe("sanctions screening policy (no automatic clearance)", () => {
  it("the system never clears or confirms a match", () => {
    expect(canSystemClearOrConfirm()).toBe(false);
    expect(HUMAN_ONLY_STATUSES).toContain("CLEARED_BY_AUTHORISED_REVIEWER");
    expect(HUMAN_ONLY_STATUSES).toContain("CONFIRMED_MATCH");
  });

  it("a system run stops at POTENTIAL_MATCH or NO_POTENTIAL_MATCH", () => {
    const valid = { valid: true, importStatus: "VALIDATED" as const, errorCategory: null, issues: [] };
    expect(deriveSystemScreeningStatus(valid, [{} as never])).toBe("POTENTIAL_MATCH");
    expect(deriveSystemScreeningStatus(valid, [])).toBe("NO_POTENTIAL_MATCH");
    expect(deriveSystemScreeningStatus({ ...valid, valid: false }, [])).toBe("SCREENING_ERROR");
    expect(deriveSystemScreeningStatus(valid, [], { stale: true })).toBe("SCREENING_STALE");
  });

  it("refuses an AI/system-initiated decision (only a human may decide)", () => {
    const check = evaluateSanctionsDecision({ context: officer, outcome: "CLEARED_NO_MATCH", reason: "x", humanInitiated: false });
    expect(check.allowed).toBe(false);
    expect(check.code).toBe("NOT_HUMAN");
  });

  it("requires a reason and the record-decisions capability", () => {
    const noReason = evaluateSanctionsDecision({ context: officer, outcome: "FALSE_POSITIVE", humanInitiated: true });
    expect(noReason.code).toBe("REASON_REQUIRED");
    const ok = evaluateSanctionsDecision({ context: officer, outcome: "FALSE_POSITIVE", reason: "DOB and nationality both contradict", humanInitiated: true });
    expect(ok.allowed).toBe(true);
  });

  it("does not let a non-compliance persona record a decision", () => {
    const solicitor = buildComplianceWorkspaceContext({ firmId: "f", userId: "u", role: "SOLICITOR" });
    expect(solicitor).toBeNull(); // solicitors never get a compliance context
  });
});

describe("sanctions review view model", () => {
  it("builds subject, candidate and decision panels for an entitled officer", async () => {
    const { snapshot, validation, entries } = await loadFixture();
    const vm = buildSanctionsReviewViewModel({
      context: officer,
      input: { kind: "PERSON", fullName: "Ivor Testcase", dateOfBirth: "1970-05-01" },
      entries,
      snapshot,
      validation,
      screeningReason: "New client onboarding",
    });
    expect(vm.entitled).toBe(true);
    if (vm.entitled) {
      expect(vm.screeningStatus).toBe("POTENTIAL_MATCH");
      expect(vm.candidates.length).toBeGreaterThan(0);
      expect(vm.decision.systemMayDecide).toBe(false);
      expect(vm.decision.availableActions).toContain("ESCALATED_TO_MLRO");
      // The candidate exposes a labelled similarity SIGNAL, not a decision.
      expect(vm.candidates[0]).toHaveProperty("nameSimilaritySignal");
    }
  });

  it("refuses to build for a workspace without the review capability", async () => {
    const { snapshot, validation, entries } = await loadFixture();
    // A minimal fake context lacking the capability.
    const noCap = { has: () => false } as never;
    const vm = buildSanctionsReviewViewModel({
      context: noCap,
      input: { kind: "PERSON", fullName: "X" },
      entries,
      snapshot,
      validation,
      screeningReason: "test",
    });
    expect(vm.entitled).toBe(false);
  });
});
