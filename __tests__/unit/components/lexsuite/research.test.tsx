// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  CitationTreatmentBadge,
  FullTextBadge,
  ProviderStatusBadge,
  SourceLabelBadge,
  RequestStateBadge,
  MemoReviewBadge,
} from "@/components/lexsuite/research/research-status";
import { AuthorityCard } from "@/components/lexsuite/research/authority-card";
import { ProviderAccessList } from "@/components/lexsuite/research/provider-access-list";
import { FeatureDisabledState, PermissionDeniedState, NotExhaustiveNotice } from "@/components/lexsuite/research/research-states";

describe("research status badges (text, never colour alone)", () => {
  it("renders citation-treatment states as readable text", () => {
    render(<CitationTreatmentBadge state="SUPERSEDED_OR_NEGATIVE_TREATMENT" />);
    expect(screen.getByText("Superseded / negative")).toBeTruthy();
  });
  it("never labels non-live sources as Live", () => {
    render(<SourceLabelBadge label="FIXTURE" />);
    expect(screen.getByText("Fixture data")).toBeTruthy();
    expect(screen.queryByText("Live")).toBeNull();
  });
  it("renders full-text, provider, request and memo states", () => {
    const { rerender } = render(<FullTextBadge state="DEEP_LINK_ONLY" />);
    expect(screen.getByText("Deep link only")).toBeTruthy();
    rerender(<ProviderStatusBadge status="ENTITLEMENT_REQUIRED" />);
    expect(screen.getByText("Entitlement required")).toBeTruthy();
    rerender(<RequestStateBadge state="REVIEW_REQUIRED" />);
    expect(screen.getByText("Review required")).toBeTruthy();
    rerender(<MemoReviewBadge state="APPROVED" />);
    expect(screen.getByText("Approved")).toBeTruthy();
  });
});

describe("AuthorityCard", () => {
  const authority = {
    authorityId: "a1",
    title: "Fictional Holdings Ltd v Example Trustees",
    neutralCitation: "[2021] EWHC 9001 (Ch)",
    court: "High Court (Chancery Division)",
    jurisdiction: "EW",
    decisionDate: "2021-06-15",
    providerKey: "find-case-law",
    providerDisplayName: "Find Case Law (fixture)",
    fullTextAccess: "DEEP_LINK_ONLY",
    citationTreatment: "TREATMENT_UNAVAILABLE",
    sourceUrl: "https://caselaw.example/id/ewhc/ch/2021/9001",
    sourceLabel: "FIXTURE",
  };

  it("shows required metadata, a meaningful source link and no relevance percentage", () => {
    render(<AuthorityCard authority={authority} />);
    expect(screen.getByText(authority.title)).toBeTruthy();
    expect(screen.getByText(/\[2021\] EWHC 9001/)).toBeTruthy();
    const link = screen.getByRole("link", { name: /Open .* at source/i });
    expect(link.getAttribute("href")).toBe(authority.sourceUrl);
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(screen.getByText("Fixture data")).toBeTruthy();
    // No relevance/confidence percentage anywhere.
    expect(document.body.textContent).not.toMatch(/\b\d+%/);
  });

  it("offers a save action when a handler is provided", () => {
    const onSave = vi.fn();
    render(<AuthorityCard authority={authority} onSave={onSave} />);
    const btn = screen.getByRole("button", { name: /Save to matter/i });
    btn.click();
    expect(onSave).toHaveBeenCalledWith("a1");
  });
});

describe("ProviderAccessList", () => {
  it("shows entitlement/config status and capabilities without leaking credentials", () => {
    render(
      <ProviderAccessList
        providers={[
          { providerKey: "lexis-uk", providerDisplayName: "Lexis+ UK", status: "ENTITLEMENT_REQUIRED", sourceLabel: "COMMERCIAL", firmEntitled: false, userEntitled: false, capabilities: { search: true, fullText: true, aiAnalysis: false, deepLink: true, citator: true, currentAwareness: true }, blocker: "Firm and user entitlement required." },
        ]}
      />,
    );
    expect(screen.getByText("Lexis+ UK")).toBeTruthy();
    expect(screen.getByText("Entitlement required")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/apiKey|token|secret/i);
  });
});

describe("research states", () => {
  it("renders explicit feature-disabled and permission-denied states", () => {
    const { rerender } = render(<FeatureDisabledState />);
    expect(screen.getByText(/not enabled/i)).toBeTruthy();
    rerender(<PermissionDeniedState />);
    expect(screen.getByText(/do not have access/i)).toBeTruthy();
    rerender(<NotExhaustiveNotice>These results are not exhaustive.</NotExhaustiveNotice>);
    expect(screen.getByRole("note").textContent).toMatch(/not exhaustive/i);
  });
});
