// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import type { DocumentVersionHistoryVM } from "@/lib/document-lifecycle/types";


let queryData: DocumentVersionHistoryVM | undefined;
let queryState = { isLoading: false, isError: false };
const apiFetch = vi.fn();

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: queryData, isLoading: queryState.isLoading, isError: queryState.isError }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@/hooks/use-api", () => ({ useApi: () => ({ apiFetch }) }));

import { VersionHistoryPanel } from "@/components/lexsuite/documents/version-history-panel";

function history(over: Partial<DocumentVersionHistoryVM> = {}): DocumentVersionHistoryVM {
  return {
    documentId: "d1",
    currentVersionNumber: 2,
    canUploadVersion: true,
    canRestore: true,
    versions: [
      { id: "v2", versionNumber: 2, originalFileName: "b.pdf", mimeType: "application/pdf", sizeLabel: "1.0 KB", status: "ACTIVE", isCurrent: true, uploadedAt: "2026-07-02T00:00:00Z", uploadedBy: "Ada Counsel", canDownload: true, canRestore: false, textComparisonSupported: false },
      { id: "v1", versionNumber: 1, originalFileName: "a.pdf", mimeType: "application/pdf", sizeLabel: "1.0 KB", status: "SUPERSEDED", isCurrent: false, uploadedAt: "2026-07-01T00:00:00Z", canDownload: true, canRestore: true, textComparisonSupported: false },
    ],
    ...over,
  };
}

beforeEach(() => {
  queryState = { isLoading: false, isError: false };
  apiFetch.mockReset();
});

describe("VersionHistoryPanel", () => {
  it("lists versions and marks the current one with text (not colour alone)", () => {
    queryData = history();
    render(<VersionHistoryPanel documentId="d1" />);
    expect(screen.getByText(/Current version:/)).toBeTruthy();
    expect(screen.getAllByText("Current").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/v1/).length).toBeGreaterThan(0);
  });

  it("offers upload-new-version and restore when permitted", () => {
    queryData = history();
    render(<VersionHistoryPanel documentId="d1" />);
    expect(screen.getByRole("button", { name: /Upload new version/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Restore/ })).toBeTruthy();
  });

  it("hides upload and restore when not authorised", () => {
    queryData = history({
      canUploadVersion: false,
      canRestore: false,
      versions: history().versions.map((v) => ({ ...v, canRestore: false })),
    });
    render(<VersionHistoryPanel documentId="d1" />);
    expect(screen.queryByRole("button", { name: /Upload new version/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Restore/ })).toBeNull();
  });

  it("shows an empty state when there is no history", () => {
    queryData = history({ versions: [], currentVersionNumber: undefined });
    render(<VersionHistoryPanel documentId="d1" />);
    expect(screen.getByText(/No version history yet/)).toBeTruthy();
  });

  it("renders a 'comparison unavailable' state for unsupported formats", async () => {
    queryData = history();
    apiFetch.mockResolvedValueOnce({
      documentId: "d1",
      baseVersionNumber: 1,
      compareVersionNumber: 2,
      metadata: [{ field: "Size", base: "1 KB", compare: "2 KB", changed: true }],
      checksumComparable: false,
      textComparison: { supported: false, reason: "Comparison unavailable for this file type" },
    });
    render(<VersionHistoryPanel documentId="d1" />);
    fireEvent.click(screen.getByRole("button", { name: /^Compare$/ }));
    await waitFor(() =>
      expect(screen.getAllByText("Comparison unavailable for this file type").length).toBeGreaterThan(0),
    );
  });
});
