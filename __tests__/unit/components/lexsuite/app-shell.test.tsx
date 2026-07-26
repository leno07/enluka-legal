// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import type { Role } from "@prisma/client";
import { render, screen } from "@testing-library/react";
import { AppShell } from "@/components/lexsuite/app-shell";

const h = vi.hoisted(() => ({ role: "ADMIN" as Role, logout: () => {} }));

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
    logout: h.logout,
  }),
}));

describe("AppShell", () => {
  it("renders a skip-to-content link and a main landmark", () => {
    h.role = "ADMIN";
    render(<AppShell><p>content</p></AppShell>);
    expect(screen.getByText("Skip to content")).toBeTruthy();
    expect(screen.getByRole("main")).toBeTruthy();
  });

  it("marks the active route with aria-current", () => {
    h.role = "ADMIN";
    render(<AppShell><p>content</p></AppShell>);
    const home = screen.getByRole("link", { name: "Home" });
    expect(home.getAttribute("aria-current")).toBe("page");
  });

  it("shows Control Centre to an admin", () => {
    h.role = "ADMIN";
    render(<AppShell><p>content</p></AppShell>);
    expect(screen.getByText("Control Centre")).toBeTruthy();
  });

  it("hides Control Centre and Time & Money from a paralegal", () => {
    h.role = "PARALEGAL";
    render(<AppShell><p>content</p></AppShell>);
    expect(screen.queryByText("Control Centre")).toBeNull();
    expect(screen.queryByText("Time & Money")).toBeNull();
    // Core items remain.
    expect(screen.getByRole("link", { name: "Home" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Matters" })).toBeTruthy();
  });

  it("exposes a sign-out control and an accessible mobile menu trigger", () => {
    h.role = "SOLICITOR";
    render(<AppShell><p>content</p></AppShell>);
    expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Open navigation menu" })).toBeTruthy();
  });
});
