// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { AiHumanReviewBanner } from "@/components/lexsuite/ai/ai-human-review-banner";
import { AiReviewInbox } from "@/components/lexsuite/ai/ai-review-inbox";
import { AiAvailabilityState } from "@/components/lexsuite/ai/ai-availability-state";
import type { AiResultMeta } from "@/components/lexsuite/ai/ai-result-meta";

const meta: AiResultMeta = {
  task: "BILLING_PROPOSAL",
  taskLabel: "Billing narrative",
  risk: "HIGH",
  reviewState: "REVIEW_REQUIRED",
  providerDisplayName: "Balanced (private)",
  promptVersion: 3,
  generatedAt: "2026-07-20T10:00:00.000Z",
  evidenceAvailable: true,
  requiredReviewer: "Finance-capable reviewer",
  executionState: "NOT_EXECUTED",
};

describe("AiHumanReviewBanner (mandatory metadata, s.7)", () => {
  it("labels the output as AI-generated and carries the verification warning", () => {
    render(<AiHumanReviewBanner meta={meta} />);
    expect(screen.getByText("AI-generated")).toBeTruthy();
    expect(screen.getByRole("note").textContent).toContain("Verify against the cited sources");
  });

  it("shows a labelled governance region with risk, review state and provenance", () => {
    render(<AiHumanReviewBanner meta={meta} />);
    expect(screen.getByRole("region", { name: /AI governance information/i })).toBeTruthy();
    expect(screen.getByText("High risk")).toBeTruthy();
    expect(screen.getByText("Awaiting human review")).toBeTruthy();
    expect(screen.getByText("Balanced (private)")).toBeTruthy();
    expect(screen.getByText("v3")).toBeTruthy();
    expect(screen.getByText("Finance-capable reviewer")).toBeTruthy();
    expect(screen.getByText("Not actioned")).toBeTruthy();
  });

  it("conveys evidence availability as text, not colour alone", () => {
    render(<AiHumanReviewBanner meta={{ ...meta, evidenceAvailable: false }} />);
    expect(screen.getByText("No supporting evidence")).toBeTruthy();
  });
});

describe("AiReviewInbox", () => {
  it("renders an explicit empty state", () => {
    render(<AiReviewInbox items={[]} />);
    expect(screen.getByText("Nothing is awaiting review.")).toBeTruthy();
  });

  it("lists items with a risk label and an accessible link", () => {
    render(
      <AiReviewInbox
        items={[
          {
            artifactId: "a1",
            taskLabel: "Deadline candidate",
            risk: "HIGH",
            matterReference: "ENL-2026-014",
            ageLabel: "2 hours ago",
            href: "/ai/reviews/a1",
          },
        ]}
      />,
    );
    const link = screen.getByRole("link", { name: /Deadline candidate/i });
    expect(link.getAttribute("href")).toBe("/ai/reviews/a1");
    expect(screen.getByText("High risk")).toBeTruthy();
  });
});

describe("AiAvailabilityState (distinguishes empty from unavailable, s.20)", () => {
  it("renders distinct text for each availability", () => {
    const { rerender } = render(<AiAvailabilityState availability="operational" />);
    expect(screen.getByText("Up to date")).toBeTruthy();
    rerender(<AiAvailabilityState availability="unavailable" note="Queue offline" />);
    expect(screen.getByText("Could not load")).toBeTruthy();
    expect(screen.getByText("Queue offline")).toBeTruthy();
    rerender(<AiAvailabilityState availability="policy-restricted" />);
    expect(screen.getByText("Restricted")).toBeTruthy();
  });
});
