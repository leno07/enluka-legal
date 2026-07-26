// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import type { DocumentSharesVM } from "@/lib/document-lifecycle/types";


let queryData: DocumentSharesVM | undefined;
let queryState = { isLoading: false, isError: false };

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: queryData, isLoading: queryState.isLoading, isError: queryState.isError }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@/hooks/use-api", () => ({ useApi: () => ({ apiFetch: vi.fn() }) }));

import { SharePanel } from "@/components/lexsuite/documents/share-panel";

function shares(over: Partial<DocumentSharesVM> = {}): DocumentSharesVM {
  return {
    documentId: "d1",
    canCreateShare: true,
    maxExpiryDays: 30,
    defaultExpiryDays: 7,
    shares: [
      { id: "s1", status: "ACTIVE", expiresAt: "2026-08-01T00:00:00Z", downloadCount: 1, maximumDownloads: 5, createdAt: "2026-07-01T00:00:00Z", createdBy: "Ada Counsel", active: true, canRevoke: true },
      { id: "s2", status: "REVOKED", expiresAt: "2026-08-01T00:00:00Z", downloadCount: 0, createdAt: "2026-06-01T00:00:00Z", active: false, canRevoke: false },
    ],
    ...over,
  };
}

beforeEach(() => {
  queryState = { isLoading: false, isError: false };
});

describe("SharePanel", () => {
  it("lists shares with explicit status labels (text, not colour alone)", () => {
    queryData = shares();
    render(<SharePanel documentId="d1" />);
    expect(screen.getByText("Active")).toBeTruthy();
    expect(screen.getByText("Revoked")).toBeTruthy();
  });

  it("offers create + revoke to authorised users", () => {
    queryData = shares();
    render(<SharePanel documentId="d1" />);
    expect(screen.getByRole("button", { name: /Create secure link/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Revoke/ })).toBeTruthy();
  });

  it("hides the create control when not authorised", () => {
    queryData = shares({ canCreateShare: false });
    render(<SharePanel documentId="d1" />);
    expect(screen.queryByRole("button", { name: /Create secure link/ })).toBeNull();
  });

  it("shows an empty state when there are no shares", () => {
    queryData = shares({ shares: [] });
    render(<SharePanel documentId="d1" />);
    expect(screen.getByText(/No secure links/)).toBeTruthy();
  });
});
