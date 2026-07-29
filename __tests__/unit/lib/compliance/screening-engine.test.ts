import { describe, it, expect } from "vitest";
import { parseSanctionsCsv } from "@/lib/compliance/sanctions/ingestion/parsers";
import { screen, assessCandidateEvidence, MATCHING_CONFIG_VERSION } from "@/lib/compliance/sanctions/screening/engine";
import { runScreening, isTriggerEnabled, SCREENING_TRIGGERS } from "@/lib/compliance/sanctions/screening/workflow";
import {
  evaluateMonitoring,
  monitoringMayAutoConvertDecision,
  type MonitoredSubject,
} from "@/lib/compliance/sanctions/screening/monitoring";
import type { SanctionsScreeningInput } from "@/lib/compliance/sanctions/contracts";

const CSV = `uniqueId,type,officialNames,aliases,weakAliases,nonLatinNames,datesOfBirth,nationalities,addresses,passports,nationalIds,companyRegs,regime
S1,Person,Ivor Testcase,I. Testcase,,Ивор,1970,Fictionland,,FIC0001,,,FICTIONAL REGIME
S2,Person,Ivor Testcase,,,,1985-01-01,Elsewhere,,,,,OTHER REGIME
S3,Organisation,Sample Holdings Ltd,,,,,,,,, FIC12345,FICTIONAL REGIME`;

const entries = parseSanctionsCsv(CSV);

const validation = { valid: true, importStatus: "VALIDATED" as const, errorCategory: null, issues: [] };

describe("screening engine — 5-state field evidence", () => {
  it("marks a partial DOB match as PARTIALLY_MATCHED", () => {
    const input: SanctionsScreeningInput = { kind: "PERSON", fullName: "Ivor Testcase", dateOfBirth: "1970-05-01" };
    const e = assessCandidateEvidence(input, entries[0])!;
    const dob = e.fields.find((f) => f.field === "dateOfBirth")!;
    // Candidate DOB is "1970"; input "1970-05-01" -> partial.
    expect(dob.state).toBe("PARTIALLY_MATCHED");
  });

  it("marks a differing DOB as CONTRADICTORY and a missing one as MISSING", () => {
    const input: SanctionsScreeningInput = { kind: "PERSON", fullName: "Ivor Testcase", dateOfBirth: "1999-12-31" };
    const s2 = assessCandidateEvidence(input, entries[1])!;
    expect(s2.fields.find((f) => f.field === "dateOfBirth")!.state).toBe("CONTRADICTORY");
    const noDob = assessCandidateEvidence({ kind: "PERSON", fullName: "Ivor Testcase" }, entries[0])!;
    expect(noDob.fields.find((f) => f.field === "dateOfBirth")!.state).toBe("MISSING");
  });

  it("marks organisation-only fields NOT_APPLICABLE for a person and vice versa", () => {
    const person = assessCandidateEvidence({ kind: "PERSON", fullName: "Ivor Testcase" }, entries[0])!;
    expect(person.fields.find((f) => f.field === "registrationNumber")!.state).toBe("NOT_APPLICABLE");
    const org = assessCandidateEvidence({ kind: "ORGANISATION", fullName: "Sample Holdings Ltd" }, entries[2])!;
    expect(org.fields.find((f) => f.field === "dateOfBirth")!.state).toBe("NOT_APPLICABLE");
  });

  it("provides a priority score as a signal, records the config version, and never merges by name", () => {
    const input: SanctionsScreeningInput = { kind: "PERSON", fullName: "Ivor Testcase", dateOfBirth: "1970" };
    const results = screen(input, entries);
    // Both S1 and S2 share the name and stay separate candidates.
    const ids = results.map((r) => r.sourceUniqueId);
    expect(ids).toContain("S1");
    expect(ids).toContain("S2");
    expect(results[0].priorityScore).toBeGreaterThan(0);
    expect(results[0].matchingConfigVersion).toBe(MATCHING_CONFIG_VERSION);
  });

  it("does not surface an unrelated subject (fuzzy similarity only prioritises)", () => {
    expect(assessCandidateEvidence({ kind: "PERSON", fullName: "Zizzle Wobbleton" }, entries[0])).toBeNull();
  });
});

describe("screening workflow", () => {
  it("produces a system status of at most POTENTIAL_MATCH (never clears/confirms)", () => {
    const result = runScreening({
      input: { kind: "PERSON", fullName: "Ivor Testcase", dateOfBirth: "1970" },
      entries,
      validation,
    });
    expect(result.status).toBe("POTENTIAL_MATCH");
    const none = runScreening({ input: { kind: "PERSON", fullName: "Nobody Here" }, entries, validation });
    expect(none.status).toBe("NO_POTENTIAL_MATCH");
  });

  it("has a configurable, approved trigger policy", () => {
    const policy = { enabledTriggers: ["MATTER_OPENING", "CLIENT_ONBOARDING"] as const, policyVersion: "v1" };
    expect(isTriggerEnabled(policy, "MATTER_OPENING")).toBe(true);
    expect(isTriggerEnabled(policy, "PERIODIC_MONITORING")).toBe(false);
    expect(SCREENING_TRIGGERS).toContain("BEFORE_RECEIPT_OF_FUNDS");
  });
});

describe("ongoing monitoring", () => {
  const subject: MonitoredSubject = {
    subscriptionId: "sub-1",
    input: { kind: "PERSON", fullName: "Ivor Testcase", dateOfBirth: "1970" },
    priorDecisions: { S1: "CLEARED" },
    alreadyAlertedIds: ["S1"],
  };

  it("does not re-alert an unchanged, already-alerted candidate (dedup)", () => {
    const alerts = evaluateMonitoring(subject, entries, { updatedIds: [], addedIds: [] });
    // S1 already alerted + unchanged -> suppressed. S2 shares the name and is new here.
    expect(alerts.every((a) => a.sourceUniqueId !== "S1")).toBe(true);
  });

  it("raises a CHANGED_CANDIDATE alert that retains the prior CLEARED decision (no auto-convert)", () => {
    const alerts = evaluateMonitoring(subject, entries, { updatedIds: ["S1"], addedIds: [] });
    const s1 = alerts.find((a) => a.sourceUniqueId === "S1")!;
    expect(s1.reason).toBe("CHANGED_CANDIDATE");
    expect(s1.priorDecision).toBe("CLEARED");
    expect(s1.explanation).toMatch(/changed/i);
    expect(monitoringMayAutoConvertDecision()).toBe(false);
  });

  it("raises NEW_CANDIDATE alerts for newly matching subjects", () => {
    const fresh: MonitoredSubject = { ...subject, priorDecisions: {}, alreadyAlertedIds: [] };
    const alerts = evaluateMonitoring(fresh, entries, { updatedIds: [], addedIds: ["S1", "S2"] });
    expect(alerts.some((a) => a.reason === "NEW_CANDIDATE")).toBe(true);
  });
});
