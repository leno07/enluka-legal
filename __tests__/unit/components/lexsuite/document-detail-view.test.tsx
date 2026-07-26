// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { DocumentDetailView } from "@/components/lexsuite/documents/document-detail-view";
import type { DocumentDetailViewModel } from "@/lib/document-workspace/types";

function makeModel(over: Partial<DocumentDetailViewModel> = {}): DocumentDetailViewModel {
  return {
    id: "d1",
    name: "witness.pdf",
    originalFileName: "witness.pdf",
    documentType: "WITNESS_STATEMENT",
    mimeType: "application/pdf",
    sizeBytes: 1024,
    sizeLabel: "1.0 KB",
    status: "Uploaded",
    matter: { id: "m1", reference: "MAT-1", title: "Aldgate", clientDisplayName: "Aldgate Holdings" },
    uploadedAt: "2026-07-01T00:00:00Z",
    uploadedBy: "Ada Counsel",
    lastUpdatedAt: "2026-07-01T00:00:00Z",
    bundleMembership: [{ bundleId: "b1", bundleTitle: "Trial bundle", status: "READY" }],
    canPreview: true,
    canDownload: true,
    canEditMetadata: true,
    canDelete: true,
    ...over,
  };
}

describe("DocumentDetailView", () => {
  it("renders the document details and bundle membership", () => {
    render(<DocumentDetailView model={makeModel()} />);
    expect(screen.getByRole("heading", { name: "witness.pdf" })).toBeTruthy();
    expect(screen.getByText("Ada Counsel")).toBeTruthy();
    expect(screen.getByText("Trial bundle")).toBeTruthy();
  });

  it("uses explicit wording when no description or bundles exist", () => {
    render(<DocumentDetailView model={makeModel({ description: undefined, bundleMembership: [] })} />);
    expect(screen.getByText("No description recorded")).toBeTruthy();
    expect(screen.getByText("Not included in any bundle.")).toBeTruthy();
  });

  it("offers preview/download only when permitted and fires the handlers", () => {
    const onPreview = vi.fn();
    const onDownload = vi.fn();
    render(<DocumentDetailView model={makeModel()} onPreview={onPreview} onDownload={onDownload} />);
    fireEvent.click(screen.getByRole("button", { name: /Preview/ }));
    fireEvent.click(screen.getByRole("button", { name: /Download/ }));
    expect(onPreview).toHaveBeenCalled();
    expect(onDownload).toHaveBeenCalled();
  });

  it("hides download for a restricted user", () => {
    render(<DocumentDetailView model={makeModel({ canDownload: false, canPreview: false })} onDownload={() => {}} onPreview={() => {}} />);
    expect(screen.queryByRole("button", { name: /Download/ })).toBeNull();
  });
});
