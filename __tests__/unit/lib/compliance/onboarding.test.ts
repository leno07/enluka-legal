import { describe, it, expect } from "vitest";
import {
  FakeOnboardingProvider,
  InfoTrackEcosAdapter,
  INFOTRACK_PREREQUISITES,
} from "@/lib/compliance/onboarding/providers";
import { WebhookVerificationError } from "@/lib/compliance/onboarding/contracts";
import {
  projectOnboardingForClient,
  type InternalOnboardingCase,
} from "@/lib/compliance/onboarding/view-models";
import { clientFacingStatus, ONBOARDING_STAGES } from "@/lib/compliance/onboarding/policies";

const SECRET = "test-signing-secret";

describe("fake onboarding provider (contract behaviour)", () => {
  const provider = new FakeOnboardingProvider();

  it("creates a workspace and requests checks with opaque references (no PII in ids)", async () => {
    const ws = await provider.createWorkspace({ firmId: "f", localReference: "case-1", subjectKind: "PERSON", displayName: "A Client" });
    expect(ws.externalReference).toBe("ws_case-1");
    const id = await provider.requestIdentityCheck({ workspace: ws, localReference: "case-1" });
    expect(id.checkType).toBe("IDENTITY");
    expect(id.externalReference).toContain("case-1");
  });

  it("verifies a correctly-signed webhook", async () => {
    const body = JSON.stringify({ eventType: "identity.complete", externalReference: "chk_id_case-1", eventId: "evt-1" });
    const signature = FakeOnboardingProvider.sign(SECRET, body);
    const event = await provider.verifyWebhook({ rawBody: body, signature, signingSecret: SECRET });
    expect(event.verified).toBe(true);
    expect(event.eventType).toBe("identity.complete");
    expect(event.eventId).toBe("evt-1");
  });

  it("rejects a webhook with a bad signature (forgery)", async () => {
    const body = JSON.stringify({ eventType: "x", externalReference: "y", eventId: "z" });
    await expect(
      provider.verifyWebhook({ rawBody: body, signature: "deadbeef", signingSecret: SECRET }),
    ).rejects.toBeInstanceOf(WebhookVerificationError);
  });

  it("rejects a webhook with a missing signature", async () => {
    const body = JSON.stringify({ eventType: "x", externalReference: "y", eventId: "z" });
    await expect(
      provider.verifyWebhook({ rawBody: body, signature: null, signingSecret: SECRET }),
    ).rejects.toMatchObject({ category: "SIGNATURE_MISSING" });
  });

  it("rejects a tampered body even if the old signature is supplied (integrity)", async () => {
    const body = JSON.stringify({ eventType: "x", externalReference: "y", eventId: "z" });
    const signature = FakeOnboardingProvider.sign(SECRET, body);
    const tampered = body.replace("\"y\"", "\"y-tampered\"");
    await expect(
      provider.verifyWebhook({ rawBody: tampered, signature, signingSecret: SECRET }),
    ).rejects.toMatchObject({ category: "SIGNATURE_INVALID" });
  });

  it("emits an eventId a caller can use to reject replays", async () => {
    const body = JSON.stringify({ eventType: "x", externalReference: "y", eventId: "evt-42" });
    const signature = FakeOnboardingProvider.sign(SECRET, body);
    const event = await provider.verifyWebhook({ rawBody: body, signature, signingSecret: SECRET });
    // The caller de-duplicates on eventId; verify it is surfaced.
    expect(event.eventId).toBe("evt-42");
  });
});

describe("future InfoTrack adapter", () => {
  it("is defined with prerequisites but not implemented in 3N", async () => {
    const adapter = new InfoTrackEcosAdapter();
    expect(adapter.providerKey).toBe("infotrack-ecos");
    expect(INFOTRACK_PREREQUISITES).toContain("webhook-signing specification");
    await expect(adapter.createWorkspace()).rejects.toThrow(/not implemented/i);
  });
});

describe("onboarding workflow policy", () => {
  it("orders the full workflow through to matter opening", () => {
    expect(ONBOARDING_STAGES[0]).toBe("ENQUIRY");
    expect(ONBOARDING_STAGES).toContain("SANCTIONS_SCREENING");
    expect(ONBOARDING_STAGES[ONBOARDING_STAGES.length - 1]).toBe("MATTER_OPENING");
  });

  it("maps internal progress to coarse client-facing statuses", () => {
    expect(clientFacingStatus({ clientActionOutstanding: true, moreInformationRequested: false, requiresFirmContact: false, completed: false })).toBe("ACTION_REQUIRED");
    expect(clientFacingStatus({ clientActionOutstanding: false, moreInformationRequested: false, requiresFirmContact: true, completed: false })).toBe("CONTACT_THE_FIRM");
    expect(clientFacingStatus({ clientActionOutstanding: false, moreInformationRequested: false, requiresFirmContact: false, completed: true })).toBe("COMPLETED");
    expect(clientFacingStatus({ clientActionOutstanding: false, moreInformationRequested: false, requiresFirmContact: false, completed: false })).toBe("UNDER_REVIEW");
  });
});

describe("client-safe onboarding projection", () => {
  const internal: InternalOnboardingCase = {
    id: "ob-1",
    signals: { clientActionOutstanding: true, moreInformationRequested: false, requiresFirmContact: false, completed: false },
    sanctionsCandidates: [{ sourceUniqueId: "FIX-0001" }],
    pepResult: { isPep: true },
    conflictResult: { conflict: "Acme Ltd" },
    internalRiskScore: 87,
    reviewerNotes: ["Escalated to MLRO, awaiting decision."],
    escalationReason: "Potential sanctions match on primary applicant.",
    tasks: [
      { id: "t1", label: "Upload proof of address", completed: false, portalVisible: true },
      { id: "t2", label: "Internal AML review", completed: false, portalVisible: false },
    ],
  };

  const projection = projectOnboardingForClient(internal);
  const serialised = JSON.stringify(projection);

  it("shows only a coarse status and client-visible tasks", () => {
    expect(projection.status).toBe("ACTION_REQUIRED");
    expect(projection.clientTasks.map((t) => t.id)).toEqual(["t1"]);
  });

  it("NEVER leaks sanctions, PEP, conflict, risk score, reviewer notes or escalation reason", () => {
    expect(serialised).not.toContain("FIX-0001");
    expect(serialised).not.toContain("isPep");
    expect(serialised).not.toContain("Acme Ltd");
    expect(serialised).not.toContain("87");
    expect(serialised).not.toContain("MLRO");
    expect(serialised).not.toContain("sanctions match");
    expect(serialised).not.toContain("Internal AML review");
  });
});
