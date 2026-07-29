import { describe, it, expect } from "vitest";
import {
  PARALEGAL_PROHIBITED_ACTIONS,
  isParalegalProhibitedAction,
  guardParalegalAction,
} from "@/lib/workspaces/paralegal/prohibited-actions";
import { buildWorkspaceContext } from "@/lib/workspaces/workspace-context";

const paralegal = buildWorkspaceContext({ firmId: "f", userId: "u", role: "PARALEGAL" });
const solicitor = buildWorkspaceContext({ firmId: "f", userId: "u", role: "SOLICITOR" });
const partner = buildWorkspaceContext({ firmId: "f", userId: "u", role: "PARTNER" });

describe("paralegal prohibited actions", () => {
  it("recognises every listed prohibited action", () => {
    for (const action of PARALEGAL_PROHIBITED_ACTIONS) {
      expect(isParalegalProhibitedAction(action)).toBe(true);
    }
    expect(isParalegalProhibitedAction("SAVE_AS_MATTER_NOTE")).toBe(false);
  });

  it("refuses and escalates every prohibited action for a paralegal", () => {
    for (const action of PARALEGAL_PROHIBITED_ACTIONS) {
      const result = guardParalegalAction(paralegal, action);
      expect(result.allowed).toBe(false);
      expect(result.escalate).toBe(true);
    }
  });

  it("allows a non-prohibited action to proceed to ordinary checks", () => {
    const result = guardParalegalAction(paralegal, "SAVE_AS_MATTER_NOTE");
    expect(result.allowed).toBe(true);
    expect(result.escalate).toBe(false);
  });

  it("lets a solicitor confirm a court deadline (high-risk review capability)", () => {
    expect(guardParalegalAction(solicitor, "CONFIRM_COURT_DEADLINE").allowed).toBe(true);
  });

  it("lets a partner release a legal hold, but never a paralegal", () => {
    expect(guardParalegalAction(partner, "RELEASE_LEGAL_HOLD").allowed).toBe(true);
    expect(guardParalegalAction(paralegal, "RELEASE_LEGAL_HOLD").allowed).toBe(false);
  });

  it("never lets anyone here clear a conflict, approve AML, file or destroy a document", () => {
    for (const context of [paralegal, solicitor, partner]) {
      for (const action of ["CLEAR_CONFLICT", "APPROVE_AML", "SUBMIT_FILING", "DESTROY_DOCUMENT"]) {
        expect(guardParalegalAction(context, action).allowed).toBe(false);
      }
    }
  });
});
