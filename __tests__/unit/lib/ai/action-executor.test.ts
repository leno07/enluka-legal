import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";
import { acceptArtifactAction, isSafeAction, SAFE_ACTIONS } from "@/lib/ai/action-executor";

/* eslint-disable @typescript-eslint/no-explicit-any */

const tenant: TenantContext = { firmId: "firm-a", userId: "u", role: "SOLICITOR" };

type Artifact = { id: string; firmId: string; task: string; reviewState: string; content: any; run: { matterId: string | null } };

function makeDb(artifact: Artifact | null, matterInFirm = true) {
  const notes: any[] = [];
  const db = {
    aiArtifact: {
      findFirst: async ({ where }: any) =>
        artifact && artifact.id === where.id && artifact.firmId === where.firmId ? artifact : null,
    },
    matter: {
      findFirst: async ({ where }: any) => (matterInFirm && where.firmId === "firm-a" ? { id: where.id } : null),
    },
    matterNote: {
      create: async ({ data }: any) => {
        notes.push(data);
        return { id: "note-1" };
      },
    },
  } as unknown as PrismaClient;
  return { db, notes };
}

const approvedSummary: Artifact = {
  id: "art-1",
  firmId: "firm-a",
  task: "CLIENT_UPDATE_DRAFT", // allowActionProposal = true
  reviewState: "APPROVED",
  content: { draft: "Dear client, here is your update." },
  run: { matterId: "m1" },
};

describe("action allow-list", () => {
  it("only recognises SAVE_AS_MATTER_NOTE", () => {
    expect(SAFE_ACTIONS).toEqual(["SAVE_AS_MATTER_NOTE"]);
    expect(isSafeAction("SAVE_AS_MATTER_NOTE")).toBe(true);
    expect(isSafeAction("CREATE_DEADLINE")).toBe(false);
    expect(isSafeAction("MOVE_CLIENT_MONEY")).toBe(false);
  });
});

describe("acceptArtifactAction", () => {
  it("saves an approved, action-permitted artifact as a matter note (human-triggered)", async () => {
    const { db, notes } = makeDb(approvedSummary);
    const res = await acceptArtifactAction({ db }, { tenant, artifactId: "art-1", actionType: "SAVE_AS_MATTER_NOTE" });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.actionType).toBe("SAVE_AS_MATTER_NOTE");
      expect(res.value.resultId).toBe("note-1");
    }
    expect(notes[0]).toMatchObject({ firmId: "firm-a", matterId: "m1", source: "AI_DERIVED", aiArtifactId: "art-1" });
    expect(notes[0].body).toContain("Dear client");
  });

  it("refuses a prohibited action type outright (no implementation exists)", async () => {
    const { db, notes } = makeDb(approvedSummary);
    const res = await acceptArtifactAction({ db }, { tenant, artifactId: "art-1", actionType: "CREATE_DEADLINE" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("FORBIDDEN");
    expect(notes).toHaveLength(0);
  });

  it("refuses an unknown action type", async () => {
    const { db } = makeDb(approvedSummary);
    const res = await acceptArtifactAction({ db }, { tenant, artifactId: "art-1", actionType: "SOMETHING_ELSE" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("FORBIDDEN");
  });

  it("refuses an artifact that has not been approved", async () => {
    const { db } = makeDb({ ...approvedSummary, reviewState: "REVIEW_REQUIRED" });
    const res = await acceptArtifactAction({ db }, { tenant, artifactId: "art-1", actionType: "SAVE_AS_MATTER_NOTE" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("CONFLICT");
  });

  it("allows saving a low-risk summary as a note (benign action needs only approval)", async () => {
    // SAVE_AS_MATTER_NOTE is benign, so it does not require the action-proposal
    // policy flag — an approved MATTER_SUMMARY can be archived as a note.
    const { db, notes } = makeDb({ ...approvedSummary, task: "MATTER_SUMMARY", content: { summary: "A reviewed summary." } });
    const res = await acceptArtifactAction({ db }, { tenant, artifactId: "art-1", actionType: "SAVE_AS_MATTER_NOTE" });
    expect(res.ok).toBe(true);
    expect(notes[0].body).toContain("reviewed summary");
  });

  it("gives a safe 404 for another firm's artifact", async () => {
    const { db } = makeDb({ ...approvedSummary, firmId: "firm-b" });
    const res = await acceptArtifactAction({ db }, { tenant, artifactId: "art-1", actionType: "SAVE_AS_MATTER_NOTE" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("NOT_FOUND");
  });

  it("refuses to write to a matter outside the firm", async () => {
    const { db } = makeDb(approvedSummary, false);
    const res = await acceptArtifactAction({ db }, { tenant, artifactId: "art-1", actionType: "SAVE_AS_MATTER_NOTE" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("NOT_FOUND");
  });
});
