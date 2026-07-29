import { describe, it, expect } from "vitest";
import {
  blockedControls,
  evaluateControl,
  evaluateHoldRelease,
  DEFAULT_HOLD_POLICY,
  type ActiveHold,
} from "@/lib/compliance/holds/policy";
import { buildComplianceWorkspaceContext } from "@/lib/compliance/compliance-context";

const officer = buildComplianceWorkspaceContext({ firmId: "f", userId: "u", role: "COLP" })!;

describe("compliance operational holds", () => {
  it("blocks matter opening and funds receipt under a sanctions review hold", () => {
    const holds: ActiveHold[] = [{ type: "SANCTIONS_REVIEW_REQUIRED" }];
    const blocked = blockedControls(holds);
    expect(blocked.has("MATTER_OPENING")).toBe(true);
    expect(blocked.has("FUNDS_RECEIPT")).toBe(true);

    expect(evaluateControl("MATTER_OPENING", holds).allowed).toBe(false);
    expect(evaluateControl("MATTER_OPENING", holds).blockingHolds).toContain("SANCTIONS_REVIEW_REQUIRED");
  });

  it("permits an action when no active hold blocks that control", () => {
    const holds: ActiveHold[] = [{ type: "SOURCE_OF_FUNDS_REQUIRED" }];
    // Source-of-funds blocks funds movement, not matter opening (default policy).
    expect(evaluateControl("MATTER_OPENING", holds).allowed).toBe(true);
    expect(evaluateControl("FUNDS_RECEIPT", holds).allowed).toBe(false);
  });

  it("uses a firm-approved policy, not a hard-coded universal rule", () => {
    const customPolicy = { ...DEFAULT_HOLD_POLICY, SOURCE_OF_FUNDS_REQUIRED: ["MATTER_OPENING"] as const };
    const holds: ActiveHold[] = [{ type: "SOURCE_OF_FUNDS_REQUIRED" }];
    expect(evaluateControl("MATTER_OPENING", holds, customPolicy).allowed).toBe(false);
  });

  it("gates hold release: human + capability + reason", () => {
    expect(evaluateHoldRelease({ context: officer, humanInitiated: false, reason: "x" }).code).toBe("NOT_HUMAN");
    expect(evaluateHoldRelease({ context: officer, humanInitiated: true }).code).toBe("REASON_REQUIRED");
    expect(evaluateHoldRelease({ context: officer, humanInitiated: true, reason: "Sanctions review cleared by MLRO" }).allowed).toBe(true);
  });

  it("does not let a non-compliance context release a hold", () => {
    const noCap = { has: () => false } as never;
    expect(evaluateHoldRelease({ context: noCap, humanInitiated: true, reason: "x" }).code).toBe("NOT_ENTITLED");
  });
});
