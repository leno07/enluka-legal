import { describe, it, expect } from "vitest";
import {
  taskRisk,
  isHighRiskTask,
  canBulkApprove,
  evaluateApproval,
} from "@/lib/ai/review-centre";
import { buildWorkspaceContext } from "@/lib/workspaces/workspace-context";

const solicitor = buildWorkspaceContext({ firmId: "f", userId: "u", role: "SOLICITOR" });
const paralegal = buildWorkspaceContext({ firmId: "f", userId: "u", role: "PARALEGAL" });
const admin = buildWorkspaceContext({ firmId: "f", userId: "u", role: "ADMIN" });

describe("Review Centre risk classification", () => {
  it("classifies deadline and billing as high risk, summaries as low", () => {
    expect(taskRisk("DEADLINE_CANDIDATE")).toBe("HIGH");
    expect(taskRisk("BILLING_PROPOSAL")).toBe("HIGH");
    expect(isHighRiskTask("MATTER_SUMMARY")).toBe(false);
    expect(taskRisk("CLIENT_UPDATE_DRAFT")).toBe("MEDIUM");
  });

  it("forbids bulk approval when any selected item is high risk", () => {
    expect(canBulkApprove(["MATTER_SUMMARY", "MATTER_QUESTION"])).toBe(true);
    expect(canBulkApprove(["MATTER_SUMMARY", "DEADLINE_CANDIDATE"])).toBe(false);
    expect(canBulkApprove(["BILLING_PROPOSAL"])).toBe(false);
  });
});

describe("Review Centre approval gate", () => {
  it("a paralegal cannot approve high-risk output", () => {
    const decision = evaluateApproval({
      context: paralegal,
      task: "DEADLINE_CANDIDATE",
      approvalReason: "looks right",
      evidenceReviewed: true,
    });
    expect(decision.allowed).toBe(false);
    expect(decision.code).toBe("NOT_ENTITLED");
  });

  it("a paralegal can approve a standard summary", () => {
    const decision = evaluateApproval({ context: paralegal, task: "MATTER_SUMMARY" });
    expect(decision.allowed).toBe(true);
    expect(decision.requiresApprovalReason).toBe(false);
  });

  it("high-risk approval requires a reason", () => {
    const decision = evaluateApproval({
      context: solicitor,
      task: "BILLING_PROPOSAL",
      evidenceReviewed: true,
    });
    expect(decision.allowed).toBe(false);
    expect(decision.code).toBe("REASON_REQUIRED");
  });

  it("high-risk approval requires evidence review", () => {
    const decision = evaluateApproval({
      context: solicitor,
      task: "BILLING_PROPOSAL",
      approvalReason: "hours verified against attendance notes",
    });
    expect(decision.allowed).toBe(false);
    expect(decision.code).toBe("EVIDENCE_REVIEW_REQUIRED");
  });

  it("a solicitor with reason + evidence review may approve high-risk output", () => {
    const decision = evaluateApproval({
      context: solicitor,
      task: "DEADLINE_CANDIDATE",
      approvalReason: "date recomputed and confirmed against the order",
      evidenceReviewed: true,
    });
    expect(decision.allowed).toBe(true);
    expect(decision.code).toBe("OK");
  });

  it("a system administrator cannot approve high-risk output", () => {
    const decision = evaluateApproval({
      context: admin,
      task: "DEADLINE_CANDIDATE",
      approvalReason: "x",
      evidenceReviewed: true,
    });
    expect(decision.allowed).toBe(false);
    expect(decision.code).toBe("NOT_ENTITLED");
  });

  it("a system administrator cannot approve even standard output (no legal review capability)", () => {
    const decision = evaluateApproval({ context: admin, task: "MATTER_SUMMARY" });
    expect(decision.allowed).toBe(false);
    expect(decision.code).toBe("NOT_ENTITLED");
  });
});
