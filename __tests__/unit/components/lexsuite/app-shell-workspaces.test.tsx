// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import type { Role } from "@prisma/client";
import { render, screen } from "@testing-library/react";
import { AppShell } from "@/components/lexsuite/app-shell";

const h = vi.hoisted(() => ({ role: "ADMIN" as Role }));

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));
vi.mock("@/providers/auth-provider", () => ({
  useAuth: () => ({
    user: {
      id: "u1",
      firstName: "Ada",
      lastName: "Counsel",
      role: h.role,
      firmName: "Test LLP",
      email: "ada@test.llp",
      firmId: "f1",
    },
    logout: () => {},
  }),
}));
// Role-aware workspaces flag ON for these cases.
vi.mock("@/providers/feature-flags-provider", () => ({
  useFeatureFlags: () => ({ role_workspaces_v2: true }),
}));

describe("AppShell role-aware workspace navigation (role_workspaces_v2)", () => {
  it("renders System Administrator platform navigation for an admin", () => {
    h.role = "ADMIN";
    render(
      <AppShell>
        <p>content</p>
      </AppShell>,
    );
    expect(screen.getByText("Platform")).toBeTruthy();
    expect(screen.getByRole("link", { name: "AI Governance" })).toBeTruthy();
    // An administrator must NOT be offered a Matters destination in their workspace.
    expect(screen.queryByRole("link", { name: "Matters" })).toBeNull();
  });

  it("renders solicitor navigation with Enluka AI", () => {
    h.role = "SOLICITOR";
    render(
      <AppShell>
        <p>content</p>
      </AppShell>,
    );
    expect(screen.getByRole("link", { name: "Home" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Enluka AI" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Matters" })).toBeTruthy();
  });

  it("shows the Compliance group to a compliance-ready partner with a live entry and reserved deeper items", () => {
    h.role = "PARTNER";
    render(
      <AppShell>
        <p>content</p>
      </AppShell>,
    );
    expect(screen.getByText("Compliance")).toBeTruthy();
    // 3N: the overview is now a live entry point to the compliance workspace.
    expect(screen.getByRole("link", { name: "Compliance Overview" })).toBeTruthy();
    // Deeper live-provider areas remain reserved ("Soon").
    expect(screen.getAllByText("Soon").length).toBeGreaterThan(0);
  });
});
