// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MatterPulse, type MatterPulseProps } from "@/components/lexsuite/matter-pulse";

const base: MatterPulseProps = {
  urgency: "low",
  nextDeadline: "Fri 14 Aug",
  openTasks: 3,
  clientSentiment: "neutral",
  wipPounds: 18450,
  riskFlags: [],
};

describe("MatterPulse", () => {
  it("renders each urgency state as text (not colour alone)", () => {
    const { rerender } = render(<MatterPulse {...base} urgency="low" />);
    expect(screen.getByText("Low urgency")).toBeTruthy();
    rerender(<MatterPulse {...base} urgency="medium" />);
    expect(screen.getByText("Medium urgency")).toBeTruthy();
    rerender(<MatterPulse {...base} urgency="high" />);
    expect(screen.getByText("High urgency")).toBeTruthy();
  });

  it("uses explicit wording for a missing deadline", () => {
    render(<MatterPulse {...base} nextDeadline={undefined} />);
    expect(screen.getByText("None confirmed")).toBeTruthy();
  });

  it("renders risk flags as text", () => {
    render(<MatterPulse {...base} riskFlags={["Directions deadline unconfirmed", "Bundle generation failed"]} />);
    expect(screen.getByText("Directions deadline unconfirmed")).toBeTruthy();
    expect(screen.getByText("Bundle generation failed")).toBeTruthy();
  });

  it("formats WIP as en-GB GBP when financials are permitted", () => {
    render(<MatterPulse {...base} wipPounds={18450} canViewFinancials />);
    expect(screen.getByText("£18,450")).toBeTruthy();
  });

  it("hides the WIP figure without financial permission", () => {
    render(<MatterPulse {...base} wipPounds={18450} />);
    expect(screen.queryByText("£18,450")).toBeNull();
    expect(screen.getByText("Restricted")).toBeTruthy();
  });

  it("exposes an accessible region label", () => {
    render(<MatterPulse {...base} />);
    expect(screen.getByRole("complementary", { name: "Matter Pulse" })).toBeTruthy();
  });
});
