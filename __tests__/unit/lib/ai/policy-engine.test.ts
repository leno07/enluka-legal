import { describe, it, expect } from "vitest";
import { evaluateAiPolicy } from "@/lib/ai/policy-engine";

describe("evaluateAiPolicy", () => {
  it("permits a low-risk matter summary for internal roles", () => {
    const d = evaluateAiPolicy({ task: "MATTER_SUMMARY", role: "PARALEGAL" });
    expect(d.allowed).toBe(true);
    expect(d.risk).toBe("LOW");
    expect(d.humanReview).toBe("REVIEW_REQUIRED");
    expect(d.allowActionProposal).toBe(false);
  });

  it("never permits a CLIENT to run internal AI tasks", () => {
    const d = evaluateAiPolicy({ task: "MATTER_SUMMARY", role: "CLIENT" });
    expect(d.allowed).toBe(false);
  });

  it("restricts HIGH-risk deadline candidates to senior reviewers", () => {
    expect(evaluateAiPolicy({ task: "DEADLINE_CANDIDATE", role: "PARALEGAL" }).allowed).toBe(false);
    const senior = evaluateAiPolicy({ task: "DEADLINE_CANDIDATE", role: "SUPERVISOR" });
    expect(senior.allowed).toBe(true);
    expect(senior.risk).toBe("HIGH");
    expect(senior.humanReview).toBe("REVIEW_REQUIRED");
  });

  it("rejects a model that is not approved for the task", () => {
    const d = evaluateAiPolicy({ task: "MATTER_SUMMARY", role: "SOLICITOR", requestedModel: "high-accuracy-private" });
    expect(d.allowed).toBe(false);
    expect(d.reason).toMatch(/not approved/i);
  });

  it("accepts an approved model for the task", () => {
    const d = evaluateAiPolicy({ task: "MATTER_SUMMARY", role: "SOLICITOR", requestedModel: "balanced-private" });
    expect(d.allowed).toBe(true);
  });

  it("always requires human review across every task", () => {
    const tasks = [
      "MATTER_SUMMARY",
      "DOCUMENT_SUMMARY",
      "MATTER_QUESTION",
      "CLIENT_UPDATE_DRAFT",
      "CHRONOLOGY_PROPOSAL",
      "DEADLINE_CANDIDATE",
      "BILLING_PROPOSAL",
    ] as const;
    for (const task of tasks) {
      expect(evaluateAiPolicy({ task, role: "ADMIN" }).humanReview).toBe("REVIEW_REQUIRED");
    }
  });
});
