// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Button } from "@/components/ui/button";

// Proves the jsdom + React Testing Library pipeline works end-to-end so that
// Milestone 1B can add real component/interaction tests. Kept intentionally
// minimal and free of brittle style assertions.
describe("Button (harness smoke)", () => {
  it("renders an accessible button with its label", () => {
    render(<Button>Save matter</Button>);
    expect(screen.getByRole("button", { name: "Save matter" })).toBeTruthy();
  });

  it("renders variant/size options without throwing", () => {
    render(
      <Button variant="destructive" size="sm">
        Delete
      </Button>,
    );
    expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
  });
});
