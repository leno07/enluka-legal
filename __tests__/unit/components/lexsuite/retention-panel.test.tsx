// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import type { RetentionVM } from "@/lib/document-lifecycle/types";


let queryData: RetentionVM | undefined;
let queryState = { isLoading: false, isError: false };

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: queryData, isLoading: queryState.isLoading, isError: queryState.isError }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@/hooks/use-api", () => ({ useApi: () => ({ apiFetch: vi.fn() }) }));

import { RetentionPanel } from "@/components/lexsuite/documents/retention-panel";

function retention(over: Partial<RetentionVM> = {}): RetentionVM {
  return {
    documentId: "d1",
    disposition: "REVIEW",
    legalHold: false,
    policyMissing: true,
    canEditRetention: true,
    canManageLegalHold: true,
    destructionAutomated: false,
    ...over,
  };
}

beforeEach(() => {
  queryState = { isLoading: false, isError: false };
});

describe("RetentionPanel", () => {
  it("shows a no-hold / no-policy default and the destruction-not-automated wording", () => {
    queryData = retention();
    render(<RetentionPanel documentId="d1" />);
    expect(screen.getByText("No legal hold")).toBeTruthy();
    expect(screen.getByText("No retention policy applied")).toBeTruthy();
    expect(screen.getByText(/not automated/i)).toBeTruthy();
  });

  it("warns clearly when a legal hold is active", () => {
    queryData = retention({ legalHold: true, legalHoldReason: "Litigation", legalHoldSetBy: "Sam Super" });
    render(<RetentionPanel documentId="d1" />);
    expect(screen.getByText("On legal hold")).toBeTruthy();
    expect(screen.getByText(/This document is under legal hold/)).toBeTruthy();
  });

  it("offers edit + apply-hold controls to an authorised user", () => {
    queryData = retention();
    render(<RetentionPanel documentId="d1" />);
    expect(screen.getByRole("button", { name: /Edit retention/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Apply legal hold/ })).toBeTruthy();
  });

  it("offers a release control when a hold is active", () => {
    queryData = retention({ legalHold: true });
    render(<RetentionPanel documentId="d1" />);
    expect(screen.getByRole("button", { name: /Release hold/ })).toBeTruthy();
  });

  it("hides all controls from an unauthorised user", () => {
    queryData = retention({ canEditRetention: false, canManageLegalHold: false });
    render(<RetentionPanel documentId="d1" />);
    expect(screen.queryByRole("button", { name: /Edit retention/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /legal hold/i })).toBeNull();
  });
});
