// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  FeatureFlagsProvider,
  useFeatureFlag,
} from "@/providers/feature-flags-provider";

function Probe({ flag }: { flag: string }) {
  const on = useFeatureFlag(flag);
  return <span>{on ? "ON" : "OFF"}</span>;
}

describe("FeatureFlagsProvider / useFeatureFlag", () => {
  it("reports a flag as ON when the provider says true", () => {
    render(
      <FeatureFlagsProvider flags={{ new_app_shell: true }}>
        <Probe flag="new_app_shell" />
      </FeatureFlagsProvider>,
    );
    expect(screen.getByText("ON")).toBeTruthy();
  });

  it("reports OFF for a false flag", () => {
    render(
      <FeatureFlagsProvider flags={{ new_app_shell: false }}>
        <Probe flag="new_app_shell" />
      </FeatureFlagsProvider>,
    );
    expect(screen.getByText("OFF")).toBeTruthy();
  });

  it("treats an unknown flag as OFF (fails safe)", () => {
    render(
      <FeatureFlagsProvider flags={{}}>
        <Probe flag="matter_pulse" />
      </FeatureFlagsProvider>,
    );
    expect(screen.getByText("OFF")).toBeTruthy();
  });
});
