// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { DocumentWorkspaceView } from "@/components/lexsuite/documents/document-workspace-view";
import type { DocumentWorkspaceViewModel } from "@/lib/document-workspace/types";

const model: DocumentWorkspaceViewModel = {
  summary: { total: 3, recent: 1, bundleFailures: 1 },
  documents: [
    {
      id: "d1",
      name: "witness-statement.pdf",
      originalFileName: "witness-statement.pdf",
      documentType: "WITNESS_STATEMENT",
      mimeType: "application/pdf",
      sizeBytes: 2048,
      sizeLabel: "2.0 KB",
      status: "Uploaded",
      matter: { id: "m1", reference: "MAT-2026-0001", title: "Aldgate", clientDisplayName: "Aldgate Holdings" },
      uploadedAt: "2026-07-24T00:00:00Z",
      uploadedBy: "Ada Counsel",
      lastUpdatedAt: "2026-07-24T00:00:00Z",
      canPreview: true,
      canDownload: true,
      canEditMetadata: true,
      canDelete: true,
    },
  ],
  bundles: [
    { id: "b1", name: "Trial bundle", status: "FAILED", matterId: "m1", matterReference: "MAT-2026-0001", documentCount: 4, updatedAt: "2026-07-20T00:00:00Z", failureMessage: "Generation failed" },
  ],
  filters: {},
  pagination: { page: 1, pageSize: 25, total: 3, totalPages: 1 },
  degraded: false,
};

const props = { hrefFor: () => "#", resetHref: "/documents" };

describe("DocumentWorkspaceView", () => {
  it("renders the heading, summary and type filters", () => {
    render(<DocumentWorkspaceView model={model} {...props} />);
    expect(screen.getByRole("heading", { name: "Document Workspace" })).toBeTruthy();
    expect(screen.getByLabelText("Search documents")).toBeTruthy();
    expect(screen.getByRole("group", { name: "Document type" })).toBeTruthy();
  });

  it("renders a document card linking to its detail with an explicit status", () => {
    render(<DocumentWorkspaceView model={model} {...props} />);
    const link = screen.getByRole("link", { name: "witness-statement.pdf" });
    expect(link.getAttribute("href")).toBe("/documents/d1");
    expect(screen.getAllByText("Uploaded").length).toBeGreaterThan(0);
    expect(screen.getByText("2.0 KB")).toBeTruthy();
  });

  it("shows a failed bundle exception", () => {
    render(<DocumentWorkspaceView model={model} {...props} />);
    expect(screen.getAllByText("Generation failed").length).toBeGreaterThan(0);
  });

  it("renders loading, error and empty states", () => {
    const { rerender } = render(<DocumentWorkspaceView isLoading {...props} />);
    expect(screen.getByRole("status")).toBeTruthy();
    rerender(<DocumentWorkspaceView isError {...props} />);
    expect(screen.getByRole("alert").textContent).toContain("Unable to load documents");
    rerender(<DocumentWorkspaceView model={{ ...model, documents: [], bundles: [] }} {...props} />);
    expect(screen.getByText("No documents yet")).toBeTruthy();
  });

  it("renders the upload slot when provided", () => {
    render(<DocumentWorkspaceView model={model} uploadSlot={<button>Upload document</button>} {...props} />);
    expect(screen.getByRole("button", { name: "Upload document" })).toBeTruthy();
  });
});
