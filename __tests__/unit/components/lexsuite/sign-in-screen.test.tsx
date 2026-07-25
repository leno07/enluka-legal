// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SignInScreen } from "@/components/lexsuite/sign-in-screen";

const h = vi.hoisted(() => ({ login: vi.fn() }));
vi.mock("@/providers/auth-provider", () => ({
  useAuth: () => ({ login: h.login }),
}));

describe("SignInScreen", () => {
  beforeEach(() => {
    h.login.mockReset();
  });

  it("renders labelled work-email and password fields with autocomplete", () => {
    render(<SignInScreen />);
    const email = screen.getByLabelText("Work email") as HTMLInputElement;
    const password = screen.getByLabelText("Password") as HTMLInputElement;
    expect(email.getAttribute("autocomplete")).toBe("username");
    expect(email.type).toBe("email");
    expect(password.getAttribute("autocomplete")).toBe("current-password");
    expect(password.type).toBe("password");
  });

  it("provides an accessible password show/hide control", () => {
    render(<SignInScreen />);
    const toggle = screen.getByRole("button", { name: "Show password" });
    fireEvent.click(toggle);
    expect((screen.getByLabelText("Password") as HTMLInputElement).type).toBe("text");
  });

  it("calls the existing auth login and shows a generic error on failure", async () => {
    h.login.mockRejectedValue(new Error("Invalid credentials"));
    render(<SignInScreen />);
    fireEvent.change(screen.getByLabelText("Work email"), {
      target: { value: "solicitor@firm.test" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "some-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(h.login).toHaveBeenCalledWith("solicitor@firm.test", "some-password"));
    // Generic message — never discloses whether the account exists.
    expect(await screen.findByText(/don't match our records/i)).toBeTruthy();
  });
});
