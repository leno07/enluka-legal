import { describe, it, expect } from "vitest";
import { Role } from "@prisma/client";
import {
  capabilitiesFor,
  personaHasCapability,
  CONFIDENTIAL_OR_MATERIAL_CAPABILITIES,
  type WorkspacePersona,
} from "@/lib/workspaces/workspace-capabilities";
import { resolvePersona, isComplianceReady } from "@/lib/workspaces/workspace-persona-resolver";
import {
  buildWorkspaceContext,
  requireCapability,
  WorkspaceAccessError,
} from "@/lib/workspaces/workspace-context";

const ALL_ROLES = Object.values(Role);

describe("persona resolution", () => {
  it("maps every role to exactly one persona (total function)", () => {
    for (const role of ALL_ROLES) {
      expect(resolvePersona(role)).toBeTruthy();
    }
  });

  it("maps ADMIN to SYSTEM_ADMIN and CLIENT to CLIENT", () => {
    expect(resolvePersona("ADMIN")).toBe("SYSTEM_ADMIN");
    expect(resolvePersona("CLIENT")).toBe("CLIENT");
  });

  it("maps senior firm roles to PRACTICE_ADMIN and fee-earners to SOLICITOR", () => {
    expect(resolvePersona("PARTNER")).toBe("PRACTICE_ADMIN");
    expect(resolvePersona("SUPERVISOR")).toBe("PRACTICE_ADMIN");
    expect(resolvePersona("COLP")).toBe("PRACTICE_ADMIN");
    expect(resolvePersona("SOLICITOR")).toBe("SOLICITOR");
    expect(resolvePersona("SENIOR_SOLICITOR")).toBe("SOLICITOR");
    expect(resolvePersona("TRAINEE")).toBe("SOLICITOR");
    expect(resolvePersona("PARALEGAL")).toBe("PARALEGAL");
  });
});

describe("System Administrator security closure", () => {
  it("SYSTEM_ADMIN holds NO confidential or material capability", () => {
    for (const capability of CONFIDENTIAL_OR_MATERIAL_CAPABILITIES) {
      expect(personaHasCapability("SYSTEM_ADMIN", capability)).toBe(false);
    }
  });

  it("SYSTEM_ADMIN cannot read confidential matter content", () => {
    expect(personaHasCapability("SYSTEM_ADMIN", "matter.confidentialContent")).toBe(false);
  });

  it("SYSTEM_ADMIN cannot approve high-risk AI, hold legal-hold or make compliance decisions", () => {
    expect(personaHasCapability("SYSTEM_ADMIN", "ai.reviewHighRisk")).toBe(false);
    expect(personaHasCapability("SYSTEM_ADMIN", "matter.legalHoldAuthority")).toBe(false);
    expect(personaHasCapability("SYSTEM_ADMIN", "compliance.decisions")).toBe(false);
  });

  it("SYSTEM_ADMIN still holds the platform-operations capabilities it needs", () => {
    expect(personaHasCapability("SYSTEM_ADMIN", "platform.operations")).toBe(true);
    expect(personaHasCapability("SYSTEM_ADMIN", "ai.governanceOperations")).toBe(true);
  });

  it("an ADMIN is never compliance-ready (administration does not inherit compliance)", () => {
    expect(isComplianceReady("ADMIN")).toBe(false);
  });
});

describe("capability boundaries by persona", () => {
  it("only CLIENT holds the client portal capability, and holds nothing else", () => {
    expect(capabilitiesFor("CLIENT")).toEqual(["client.portal"]);
    const others: WorkspacePersona[] = [
      "SYSTEM_ADMIN",
      "PRACTICE_ADMIN",
      "SOLICITOR",
      "PARALEGAL",
    ];
    for (const persona of others) {
      expect(personaHasCapability(persona, "client.portal")).toBe(false);
    }
  });

  it("PARALEGAL may prepare AI and review standard output, but NOT high-risk", () => {
    expect(personaHasCapability("PARALEGAL", "ai.prepare")).toBe(true);
    expect(personaHasCapability("PARALEGAL", "ai.reviewStandard")).toBe(true);
    expect(personaHasCapability("PARALEGAL", "ai.reviewHighRisk")).toBe(false);
    expect(personaHasCapability("PARALEGAL", "finance.operations")).toBe(false);
    expect(personaHasCapability("PARALEGAL", "matter.legalHoldAuthority")).toBe(false);
  });

  it("SOLICITOR may review high-risk AI and operate finance, but not firm-wide operations", () => {
    expect(personaHasCapability("SOLICITOR", "ai.reviewHighRisk")).toBe(true);
    expect(personaHasCapability("SOLICITOR", "finance.operations")).toBe(true);
    expect(personaHasCapability("SOLICITOR", "firm.operations")).toBe(false);
  });

  it("compliance.decisions is held ONLY by the reserved compliance persona", () => {
    for (const persona of ["SYSTEM_ADMIN", "PRACTICE_ADMIN", "SOLICITOR", "PARALEGAL", "CLIENT"] as WorkspacePersona[]) {
      expect(personaHasCapability(persona, "compliance.decisions")).toBe(false);
    }
    expect(personaHasCapability("COMPLIANCE_OFFICER_READY", "compliance.decisions")).toBe(true);
  });
});

describe("workspace context", () => {
  it("derives persona and capabilities strictly from the trusted tenant role", () => {
    const ctx = buildWorkspaceContext({ firmId: "firm-1", userId: "user-1", role: "ADMIN" });
    expect(ctx.persona).toBe("SYSTEM_ADMIN");
    expect(ctx.firmId).toBe("firm-1");
    expect(ctx.has("matter.confidentialContent")).toBe(false);
    expect(ctx.has("platform.operations")).toBe(true);
  });

  it("requireCapability throws WorkspaceAccessError when the capability is absent", () => {
    const ctx = buildWorkspaceContext({ firmId: "firm-1", userId: "user-1", role: "ADMIN" });
    expect(() => requireCapability(ctx, "matter.confidentialContent")).toThrow(WorkspaceAccessError);
    expect(() => requireCapability(ctx, "platform.operations")).not.toThrow();
  });

  it("appends the reserved compliance navigation only for compliance-ready non-admins", () => {
    const partner = buildWorkspaceContext({ firmId: "f", userId: "u", role: "PARTNER" });
    expect(partner.complianceReady).toBe(true);
    expect(partner.navigation.some((g) => g.id === "compliance")).toBe(true);

    const admin = buildWorkspaceContext({ firmId: "f", userId: "u", role: "ADMIN" });
    expect(admin.complianceReady).toBe(false);
    expect(admin.navigation.some((g) => g.id === "compliance")).toBe(false);
  });
});
