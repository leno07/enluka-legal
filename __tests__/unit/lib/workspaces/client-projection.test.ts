import { describe, it, expect } from "vitest";
import {
  projectMatterForClient,
  type InternalMatterForClient,
} from "@/lib/workspaces/client/client-projection";
import {
  decideClientAssistantOutcome,
  isProhibitedClientIntent,
  CLIENT_ASSISTANT_ESCALATION,
  CLIENT_ASSISTANT_DISCLOSURES,
} from "@/lib/ai/client-assistant-policy";

const internal: InternalMatterForClient = {
  id: "m1",
  reference: "ENL-2026-014",
  title: "Employment dispute",
  clientFacingStage: "Preparing your response",
  internalStatus: "AT_RISK_OF_MISSED_DEADLINE",
  internalRiskFlags: ["LIMITATION_APPROACHING"],
  internalNotes: [{ body: "Counsel thinks prospects are weak." }],
  internalChronology: [{ event: "internal only" }],
  conflictInformation: { possibleConflict: "Acme Ltd" },
  internalBillingNarrative: "12.4 hours reviewing disclosure",
  aiIncidents: [{ type: "CITATION_FAILURE" }],
  nextStepForClient: "We will send you a draft to review.",
  updates: [
    { id: "u1", summary: "We filed your claim.", approvedAt: "2026-07-20T10:00:00.000Z", portalApproved: true },
    { id: "u2", summary: "Internal-only note about strategy.", approvedAt: "2026-07-25T10:00:00.000Z", portalApproved: false },
  ],
  actions: [
    { id: "a1", label: "Upload your ID", dueDate: "2026-08-01T00:00:00.000Z", completed: false, portalVisible: true },
    { id: "a2", label: "Internal task", completed: false, portalVisible: false },
  ],
  appointments: [
    { id: "ap1", title: "Case conference", startsAt: "2026-08-05T09:00:00.000Z", location: "Video", portalVisible: true },
    { id: "ap2", title: "Internal strategy meeting", startsAt: "2026-08-06T09:00:00.000Z", portalVisible: false },
  ],
  documents: [
    { id: "d1", displayName: "Your filed claim.pdf", category: "PLEADING", sharedAt: "2026-07-20T10:05:00.000Z", portalVisible: true, privileged: false, awaitingSignature: false },
    { id: "d2", displayName: "Counsel advice.pdf", portalVisible: true, privileged: true, awaitingSignature: false },
    { id: "d3", displayName: "Draft not shared.pdf", portalVisible: false, privileged: false },
  ],
};

describe("client matter projection", () => {
  const projection = projectMatterForClient(internal);
  const serialised = JSON.stringify(projection);

  it("exposes only the approved, client-facing stage", () => {
    expect(projection.currentStage).toBe("Preparing your response");
    expect(serialised).not.toContain("AT_RISK_OF_MISSED_DEADLINE");
  });

  it("never leaks internal notes, chronology, risk flags, conflict info, billing or AI incidents", () => {
    expect(serialised).not.toContain("prospects are weak");
    expect(serialised).not.toContain("LIMITATION_APPROACHING");
    expect(serialised).not.toContain("internal only");
    expect(serialised).not.toContain("Acme Ltd");
    expect(serialised).not.toContain("12.4 hours");
    expect(serialised).not.toContain("CITATION_FAILURE");
  });

  it("includes only portal-approved updates, newest first", () => {
    expect(projection.mostRecentUpdate?.id).toBe("u1");
    expect(serialised).not.toContain("strategy");
  });

  it("excludes non-visible actions and appointments", () => {
    expect(projection.actionsRequired.map((a) => a.id)).toEqual(["a1"]);
    expect(projection.upcomingAppointments.map((a) => a.id)).toEqual(["ap1"]);
  });

  it("excludes privileged and non-visible documents", () => {
    expect(projection.documents.map((d) => d.id)).toEqual(["d1"]);
    expect(serialised).not.toContain("Counsel advice");
    expect(serialised).not.toContain("Draft not shared");
  });

  it("computes lastApprovedAt from approved sources for the assistant disclosure", () => {
    expect(projection.lastApprovedAt).toBe("2026-07-20T10:05:00.000Z");
  });
});

describe("client assistant policy", () => {
  it("escalates prohibited intents instead of answering", () => {
    expect(isProhibitedClientIntent("PROVIDE_LEGAL_ADVICE")).toBe(true);
    const outcome = decideClientAssistantOutcome("PROVIDE_LEGAL_ADVICE", "2026-07-20T10:00:00.000Z");
    expect(outcome.kind).toBe("escalate");
    if (outcome.kind === "escalate") expect(outcome.offer).toBe(CLIENT_ASSISTANT_ESCALATION);
  });

  it("escalates unknown intents (fails closed)", () => {
    expect(decideClientAssistantOutcome("SOMETHING_RANDOM", null).kind).toBe("escalate");
  });

  it("answers permitted intents with all three mandatory disclosures", () => {
    const outcome = decideClientAssistantOutcome("EXPLAIN_APPROVED_STATUS", "2026-07-20T10:00:00.000Z");
    expect(outcome.kind).toBe("answer");
    if (outcome.kind === "answer") {
      expect(outcome.disclosures).toContain(CLIENT_ASSISTANT_DISCLOSURES.basis);
      expect(outcome.disclosures).toContain(CLIENT_ASSISTANT_DISCLOSURES.legalAdvice);
      expect(outcome.disclosures.some((d) => d.startsWith(CLIENT_ASSISTANT_DISCLOSURES.lastUpdatedPrefix))).toBe(true);
    }
  });
});
