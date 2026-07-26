// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { PublicShareView } from "@/app/share/document/[token]/public-share-view";


const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

describe("PublicShareView", () => {
  it("shows a generic unavailable state for an invalid/expired/revoked link", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false });
    render(<PublicShareView token="whatever" />);
    await waitFor(() => expect(screen.getByText("This link is unavailable")).toBeTruthy());
    // No document details are leaked.
    expect(screen.queryByText(/matter/i)).toBeNull();
  });

  it("renders the minimum document name + a download action on success", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        document: { fileName: "brief.pdf", sizeLabel: "1.0 KB", expiresAt: "2026-08-01T00:00:00Z", downloadsRemaining: 4 },
        downloadUrl: "https://signed.example/brief",
      }),
    });
    render(<PublicShareView token="valid-token" />);
    await waitFor(() => expect(screen.getByRole("heading", { name: "brief.pdf" })).toBeTruthy());
    const link = screen.getByRole("link", { name: /Download document/ });
    expect(link.getAttribute("href")).toBe("https://signed.example/brief");
    expect(screen.getByText(/4 download\(s\) remaining/)).toBeTruthy();
  });
});
