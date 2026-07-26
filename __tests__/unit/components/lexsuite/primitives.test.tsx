// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PasswordInput } from "@/components/lexsuite/password-input";
import { StatusBadge } from "@/components/lexsuite/status-badge";
import { InlineAlert } from "@/components/lexsuite/inline-alert";
import { EmptyState } from "@/components/lexsuite/empty-state";
import { Button } from "@/components/ui/button";

describe("PasswordInput", () => {
  it("toggles visibility via an accessible show/hide control", () => {
    render(<PasswordInput aria-label="Password" defaultValue="secret" />);
    const input = screen.getByLabelText("Password") as HTMLInputElement;
    expect(input.type).toBe("password");
    const toggle = screen.getByRole("button", { name: "Show password" });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(toggle);
    expect((screen.getByLabelText("Password") as HTMLInputElement).type).toBe("text");
    expect(screen.getByRole("button", { name: "Hide password" }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("StatusBadge", () => {
  it("renders its status as readable text", () => {
    render(<StatusBadge tone="danger">Bundle generation failed</StatusBadge>);
    expect(screen.getByText("Bundle generation failed")).toBeTruthy();
  });
});

describe("InlineAlert", () => {
  it("uses role=alert for assertive variants and includes a text label", () => {
    render(<InlineAlert variant="danger" title="Unable to sign in">Check your details</InlineAlert>);
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Problem");
    expect(alert.textContent).toContain("Unable to sign in");
  });

  it("uses role=status for informational variants", () => {
    render(<InlineAlert variant="info">Heads up</InlineAlert>);
    expect(screen.getByRole("status")).toBeTruthy();
  });
});

describe("EmptyState", () => {
  it("renders a title and a single action", () => {
    render(
      <EmptyState
        title="Nothing here yet"
        description="It will fill in as work arrives."
        action={<Button>Create matter</Button>}
      />,
    );
    expect(screen.getByText("Nothing here yet")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Create matter" })).toBeTruthy();
  });
});

describe("Button states", () => {
  it("supports a disabled state with an accessible name", () => {
    render(<Button disabled>Save</Button>);
    const btn = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });
});
