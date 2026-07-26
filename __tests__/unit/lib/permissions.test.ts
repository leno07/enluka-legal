import { describe, it, expect } from "vitest";
import type { Role } from "@prisma/client";
import { checkPermission } from "@/lib/permissions";

const ALL_ROLES: Role[] = [
  "PARALEGAL",
  "TRAINEE",
  "SOLICITOR",
  "SENIOR_SOLICITOR",
  "SUPERVISOR",
  "PARTNER",
  "COLP",
  "ADMIN",
];

describe("checkPermission — deny by default", () => {
  it("denies an action not present in the matrix for a resource", () => {
    // `matter` has no `manage` action defined.
    expect(checkPermission("ADMIN", "matter", "manage")).toBe(false);
    // `notification` only defines read/update.
    expect(checkPermission("ADMIN", "notification", "delete")).toBe(false);
    expect(checkPermission("ADMIN", "notification", "create")).toBe(false);
  });

  it("denies an unknown resource for every role", () => {
    for (const role of ALL_ROLES) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect(checkPermission(role, "spaceship" as any, "read")).toBe(false);
    }
  });
});

describe("checkPermission — matter", () => {
  it("allows read for every role from PARALEGAL up", () => {
    for (const role of ALL_ROLES) {
      expect(checkPermission(role, "matter", "read")).toBe(true);
    }
  });

  it("requires SOLICITOR or above to create/update", () => {
    expect(checkPermission("PARALEGAL", "matter", "create")).toBe(false);
    expect(checkPermission("TRAINEE", "matter", "create")).toBe(false);
    expect(checkPermission("SOLICITOR", "matter", "create")).toBe(true);
    expect(checkPermission("PARTNER", "matter", "update")).toBe(true);
  });

  it("restricts delete to ADMIN", () => {
    for (const role of ALL_ROLES.filter((r) => r !== "ADMIN")) {
      expect(checkPermission(role, "matter", "delete")).toBe(false);
    }
    expect(checkPermission("ADMIN", "matter", "delete")).toBe(true);
  });
});

describe("checkPermission — administrative resources stay restricted", () => {
  it("audit_log read is COLP or above only", () => {
    for (const role of ["PARALEGAL", "SOLICITOR", "SUPERVISOR", "PARTNER"] as Role[]) {
      expect(checkPermission(role, "audit_log", "read")).toBe(false);
    }
    expect(checkPermission("COLP", "audit_log", "read")).toBe(true);
    expect(checkPermission("ADMIN", "audit_log", "read")).toBe(true);
  });

  it("escalation_policy create is ADMIN-only; read is SUPERVISOR or above", () => {
    expect(checkPermission("SUPERVISOR", "escalation_policy", "create")).toBe(false);
    expect(checkPermission("ADMIN", "escalation_policy", "create")).toBe(true);
    expect(checkPermission("SOLICITOR", "escalation_policy", "read")).toBe(false);
    expect(checkPermission("SUPERVISOR", "escalation_policy", "read")).toBe(true);
  });

  it("firm manage is ADMIN-only; update requires PARTNER or above", () => {
    expect(checkPermission("PARTNER", "firm", "manage")).toBe(false);
    expect(checkPermission("ADMIN", "firm", "manage")).toBe(true);
    expect(checkPermission("SUPERVISOR", "firm", "update")).toBe(false);
    expect(checkPermission("PARTNER", "firm", "update")).toBe(true);
  });
});

describe("checkPermission — lower-privilege roles never receive admin power", () => {
  it("PARALEGAL is denied every destructive/administrative action", () => {
    const forbidden: Array<[Parameters<typeof checkPermission>[1], Parameters<typeof checkPermission>[2]]> = [
      ["matter", "delete"],
      ["document", "delete"],
      ["bundle", "delete"],
      ["firm", "manage"],
      ["firm", "update"],
      ["firm_member", "create"],
      ["escalation_policy", "create"],
      ["audit_log", "read"],
    ];
    for (const [resource, action] of forbidden) {
      expect(checkPermission("PARALEGAL", resource, action)).toBe(false);
    }
  });
});
