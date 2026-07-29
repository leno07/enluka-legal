import { describe, it, expect } from "vitest";
import { Role } from "@prisma/client";
import {
  capabilitiesFor,
  personaHasCapability,
} from "@/lib/workspaces/workspace-capabilities";
import {
  buildComplianceWorkspaceContext,
  isComplianceEntitled,
} from "@/lib/compliance/compliance-context";

const COMPLIANCE_CAPS = [
  "compliance.decisions",
  "compliance.viewCases",
  "compliance.reviewSanctions",
  "compliance.requestInformation",
  "compliance.recordDecisions",
  "compliance.escalateMlro",
  "compliance.viewIdentityStatus",
  "compliance.viewPepStatus",
  "compliance.viewSourceOfFunds",
  "compliance.managePolicies",
  "compliance.viewAuditEvidence",
] as const;

describe("Compliance Officer persona (3N)", () => {
  it("holds the full compliance capability set", () => {
    for (const cap of COMPLIANCE_CAPS) {
      expect(personaHasCapability("COMPLIANCE_OFFICER", cap)).toBe(true);
    }
  });

  it("does NOT hold matter, finance, legal-hold or high-risk-AI capability (compliance-only)", () => {
    for (const cap of ["matter.confidentialContent", "matter.legalWork", "finance.operations", "matter.legalHoldAuthority", "ai.reviewHighRisk"] as const) {
      expect(personaHasCapability("COMPLIANCE_OFFICER", cap)).toBe(false);
    }
  });
});

describe("compliance workspace context entitlement", () => {
  it("grants a COMPLIANCE_OFFICER context to compliance-entitled roles (COLP, PARTNER)", () => {
    for (const role of ["COLP", "PARTNER"] as Role[]) {
      const ctx = buildComplianceWorkspaceContext({ firmId: "f", userId: "u", role });
      expect(ctx).not.toBeNull();
      expect(ctx?.persona).toBe("COMPLIANCE_OFFICER");
      expect(ctx?.has("compliance.recordDecisions")).toBe(true);
    }
  });

  it("REFUSES a compliance context to a System Administrator (fails closed to null)", () => {
    expect(buildComplianceWorkspaceContext({ firmId: "f", userId: "u", role: "ADMIN" })).toBeNull();
    expect(isComplianceEntitled("ADMIN")).toBe(false);
  });

  it("refuses a compliance context to ordinary fee-earners and clients", () => {
    for (const role of ["SOLICITOR", "PARALEGAL", "CLIENT", "TRAINEE"] as Role[]) {
      expect(buildComplianceWorkspaceContext({ firmId: "f", userId: "u", role })).toBeNull();
    }
  });

  it("gives the compliance context its own navigation, not the reserved stub", () => {
    const ctx = buildComplianceWorkspaceContext({ firmId: "f", userId: "u", role: "COLP" });
    const ids = ctx?.navigation.map((g) => g.id) ?? [];
    expect(ids).toContain("compliance-main");
    // It must not carry the primary-persona reserved "compliance" pointer group.
    expect(ids).not.toContain("compliance");
  });

  it("system administrators never hold compliance capabilities directly", () => {
    expect(capabilitiesFor("SYSTEM_ADMIN").some((c) => c.startsWith("compliance."))).toBe(false);
  });
});
