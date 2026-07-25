import { describe, it, expect } from "vitest";
import type { Role } from "@prisma/client";
import {
  ROLE_HIERARCHY,
  ROLE_LABELS,
  hasMinRole,
  isAtLeastSolicitor,
  isAdmin,
  canManageFirm,
  canViewAuditLog,
} from "@/lib/roles";

const ORDER: Role[] = [
  "PARALEGAL",
  "TRAINEE",
  "SOLICITOR",
  "SENIOR_SOLICITOR",
  "SUPERVISOR",
  "PARTNER",
  "COLP",
  "ADMIN",
];

describe("role hierarchy", () => {
  it("is strictly increasing in the documented order", () => {
    for (let i = 1; i < ORDER.length; i++) {
      expect(ROLE_HIERARCHY[ORDER[i]]).toBeGreaterThan(ROLE_HIERARCHY[ORDER[i - 1]]);
    }
  });

  it("gives every role a human label", () => {
    for (const role of ORDER) {
      expect(ROLE_LABELS[role]).toBeTruthy();
    }
  });
});

describe("hasMinRole", () => {
  it("grants when the user role meets or exceeds the requirement", () => {
    expect(hasMinRole("ADMIN", "PARALEGAL")).toBe(true);
    expect(hasMinRole("SOLICITOR", "SOLICITOR")).toBe(true);
    expect(hasMinRole("PARTNER", "SUPERVISOR")).toBe(true);
  });

  it("denies when the user role is below the requirement", () => {
    expect(hasMinRole("PARALEGAL", "ADMIN")).toBe(false);
    expect(hasMinRole("TRAINEE", "SOLICITOR")).toBe(false);
  });

  it("fails safe for an unknown/invalid role", () => {
    // A role not present in the hierarchy must never satisfy a requirement.
    expect(hasMinRole("SUPERUSER" as Role, "PARALEGAL")).toBe(false);
    expect(hasMinRole("" as Role, "PARALEGAL")).toBe(false);
  });
});

describe("privilege helpers", () => {
  it("isAdmin is true only for ADMIN", () => {
    expect(isAdmin("ADMIN")).toBe(true);
    for (const role of ORDER.filter((r) => r !== "ADMIN")) {
      expect(isAdmin(role)).toBe(false);
    }
    expect(isAdmin("BOGUS" as Role)).toBe(false);
  });

  it("isAtLeastSolicitor excludes paralegals and trainees", () => {
    expect(isAtLeastSolicitor("PARALEGAL")).toBe(false);
    expect(isAtLeastSolicitor("TRAINEE")).toBe(false);
    expect(isAtLeastSolicitor("SOLICITOR")).toBe(true);
    expect(isAtLeastSolicitor("PARTNER")).toBe(true);
  });

  it("canManageFirm requires PARTNER or above", () => {
    expect(canManageFirm("SUPERVISOR")).toBe(false);
    expect(canManageFirm("SENIOR_SOLICITOR")).toBe(false);
    expect(canManageFirm("PARTNER")).toBe(true);
    expect(canManageFirm("COLP")).toBe(true);
    expect(canManageFirm("ADMIN")).toBe(true);
  });

  it("canViewAuditLog is restricted to ADMIN and COLP", () => {
    expect(canViewAuditLog("ADMIN")).toBe(true);
    expect(canViewAuditLog("COLP")).toBe(true);
    // Deliberately restricted: even PARTNER (a lower tier than COLP is higher
    // than) cannot view the audit log under the current rule.
    expect(canViewAuditLog("PARTNER")).toBe(false);
    expect(canViewAuditLog("SUPERVISOR")).toBe(false);
    expect(canViewAuditLog("SOLICITOR")).toBe(false);
    expect(canViewAuditLog("PARALEGAL")).toBe(false);
  });
});
