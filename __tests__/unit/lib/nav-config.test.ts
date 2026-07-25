import { describe, it, expect } from "vitest";
import type { Role } from "@prisma/client";
import { visibleNavFor, activeHref, NAV_ITEMS } from "@/components/lexsuite/nav-config";

describe("visibleNavFor", () => {
  it("hides finance, insights and control centre from a paralegal", () => {
    const labels = visibleNavFor("PARALEGAL").map((i) => i.label);
    expect(labels).toContain("Home");
    expect(labels).toContain("Matters");
    expect(labels).not.toContain("Time & Money");
    expect(labels).not.toContain("Insights");
    expect(labels).not.toContain("Control Centre");
  });

  it("shows Control Centre only to ADMIN and COLP", () => {
    for (const role of ["PARALEGAL", "SOLICITOR", "PARTNER"] as Role[]) {
      expect(visibleNavFor(role).map((i) => i.label)).not.toContain("Control Centre");
    }
    for (const role of ["COLP", "ADMIN"] as Role[]) {
      expect(visibleNavFor(role).map((i) => i.label)).toContain("Control Centre");
    }
  });

  it("shows finance to solicitors and above", () => {
    expect(visibleNavFor("SOLICITOR").map((i) => i.label)).toContain("Time & Money");
  });

  it("never emits an item whose visibility rule denies the role", () => {
    for (const item of visibleNavFor("PARALEGAL")) {
      expect(item.visible ? item.visible("PARALEGAL") : true).toBe(true);
    }
  });
});

describe("activeHref", () => {
  it("matches the exact and nested routes, preferring the longest", () => {
    expect(activeHref("/dashboard")).toBe("/dashboard");
    expect(activeHref("/matters/abc")).toBe("/matters");
    expect(activeHref("/admin/audit-log")).toBe("/admin");
    expect(activeHref("/nowhere")).toBeNull();
  });

  it("every nav item has a stable href and label", () => {
    for (const item of NAV_ITEMS) {
      expect(item.href.startsWith("/")).toBe(true);
      expect(item.label.length).toBeGreaterThan(0);
    }
  });
});
