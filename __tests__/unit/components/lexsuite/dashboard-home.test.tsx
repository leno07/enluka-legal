// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { DashboardHome } from "@/components/lexsuite/dashboard-home";

const metrics = {
  activeMatters: 12,
  upcomingDeadlines: 4,
  overdue: 1,
  unreadNotifications: 7,
};

describe("DashboardHome", () => {
  it("renders priority content before the secondary metrics", () => {
    const { container } = render(
      <DashboardHome firstName="Ada" role="ADMIN" metrics={metrics} />,
    );
    const text = container.textContent ?? "";
    expect(text.indexOf("Today's priorities")).toBeGreaterThanOrEqual(0);
    expect(text.indexOf("Today's priorities")).toBeLessThan(text.indexOf("Active matters"));
  });

  it("uses real operational status labels", () => {
    render(<DashboardHome firstName="Ada" role="ADMIN" metrics={metrics} />);
    expect(screen.getByText("Awaiting approval")).toBeTruthy();
    expect(screen.getByText("Bundle generation failed")).toBeTruthy();
    expect(screen.getByText("Conflict review required")).toBeTruthy();
  });

  it("hides finance and control-centre panels from a paralegal", () => {
    render(<DashboardHome firstName="Sam" role="PARALEGAL" metrics={metrics} />);
    expect(screen.queryByText("Time & Money")).toBeNull();
    expect(screen.queryByText("Control Centre")).toBeNull();
  });

  it("shows finance and control-centre panels to an admin", () => {
    render(<DashboardHome firstName="Ada" role="ADMIN" metrics={metrics} />);
    expect(screen.getByText("Time & Money")).toBeTruthy();
    expect(screen.getByText("Control Centre")).toBeTruthy();
  });

  it("renders safely with no metrics (shows placeholders)", () => {
    render(<DashboardHome firstName="Ada" role="SOLICITOR" />);
    // Em-dash placeholders where live numbers are unavailable.
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
  });
});
