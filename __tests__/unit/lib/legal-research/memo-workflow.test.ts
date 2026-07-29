import { describe, it, expect } from "vitest";
import { buildWorkspaceContext } from "@/lib/workspaces/workspace-context";
import {
  DeterministicMemoGenerator,
  generateResearchMemo,
  reviewResearchMemo,
  type ResearchMemoGenerator,
  type SelectedAuthority,
} from "@/lib/legal-research/memo-workflow";
import { resolveProviderEntitlements } from "@/lib/legal-research/repository";

const solicitor = buildWorkspaceContext({ firmId: "f", userId: "u", role: "SOLICITOR" });
const paralegal = buildWorkspaceContext({ firmId: "f", userId: "u", role: "PARALEGAL" });
const admin = buildWorkspaceContext({ firmId: "f", userId: "u", role: "ADMIN" });

const selected: SelectedAuthority[] = [
  { id: "auth-1", neutralCitation: "[2021] EWHC 9001 (Ch)", title: "Fictional Holdings Ltd v Example Trustees" },
  { id: "auth-2", neutralCitation: "[2022] EWCA Civ 9002", title: "Sample v Illustration Council" },
];

describe("AI research-memo workflow (Gate A s.9)", () => {
  const deps = { generator: new DeterministicMemoGenerator() };

  it("produces a REVIEW_REQUIRED, source-linked, non-exhaustive draft citing only selected authorities", async () => {
    const result = await generateResearchMemo(deps, {
      workspace: solicitor,
      hasMatterAccess: true,
      question: "Is there a duty of care?",
      jurisdiction: "EW",
      selectedAuthorities: selected,
      providersUsed: ["find-case-law"],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.draft.metadata.reviewState).toBe("REVIEW_REQUIRED");
      expect(result.draft.metadata.approvalState).toBe("NOT_APPROVED");
      expect(result.draft.citationCheck.valid).toBe(true);
      expect(result.draft.metadata.authoritiesSelected).toEqual(["auth-1", "auth-2"]);
      expect(result.draft.bodyText).toMatch(/not exhaustive/i);
    }
  });

  it("fails closed without matter access or research capability", async () => {
    const noAccess = await generateResearchMemo(deps, { workspace: solicitor, hasMatterAccess: false, question: "q", jurisdiction: "EW", selectedAuthorities: selected, providersUsed: [] });
    expect(noAccess.ok).toBe(false);
    if (!noAccess.ok) expect(noAccess.code).toBe("NO_MATTER_ACCESS");

    const adminTry = await generateResearchMemo(deps, { workspace: admin, hasMatterAccess: true, question: "q", jurisdiction: "EW", selectedAuthorities: selected, providersUsed: [] });
    expect(adminTry.ok).toBe(false);
    if (!adminTry.ok) expect(adminTry.code).toBe("NOT_ENTITLED");
  });

  it("rejects a generator that invents a citation outside the selected set", async () => {
    const rogue: ResearchMemoGenerator = {
      async generate() {
        return { bodyText: "cites a fabricated case", citedAuthorityIds: ["auth-1", "fabricated-99"], limitations: [], missingSources: [], unsupportedPoints: [], provider: "fake", model: "x", promptVersion: 1 };
      },
    };
    const result = await generateResearchMemo({ generator: rogue }, { workspace: solicitor, hasMatterAccess: true, question: "q", jurisdiction: "EW", selectedAuthorities: selected, providersUsed: [] });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("INVENTED_CITATION");
  });

  it("never auto-approves: a paralegal cannot approve; a solicitor needs a clean draft + reason", async () => {
    const result = await generateResearchMemo(deps, { workspace: solicitor, hasMatterAccess: true, question: "q", jurisdiction: "EW", selectedAuthorities: selected, providersUsed: [] });
    if (!result.ok) throw new Error("expected draft");
    // Paralegal cannot approve.
    expect(reviewResearchMemo({ workspace: paralegal, draft: result.draft, reason: "looks fine" }).approved).toBe(false);
    // Solicitor without a reason cannot approve.
    expect(reviewResearchMemo({ workspace: solicitor, draft: result.draft }).code).toBe("REASON_REQUIRED");
    // Solicitor with a reason and a clean draft may approve.
    expect(reviewResearchMemo({ workspace: solicitor, draft: result.draft, reason: "authorities verified" }).approved).toBe(true);
  });
});

describe("provider entitlement resolution (cross-firm safe)", () => {
  it("separates firm-wide and user grants and is firm-scoped", async () => {
    // A fake Prisma that records the where clause and returns rows.
    const captured: { where?: unknown } = {};
    const fakeDb = {
      legalResearchProviderEntitlement: {
        findMany: async ({ where }: { where: unknown }) => {
          captured.where = where;
          return [
            { providerKey: "lexis-uk", userId: null }, // firm-wide
            { providerKey: "westlaw-uk", userId: "u" }, // this user
            { providerKey: "westlaw-uk", userId: "other" }, // another user — excluded
          ];
        },
      },
    } as never;
    const result = await resolveProviderEntitlements(fakeDb, { firmId: "f", userId: "u", role: "SOLICITOR" });
    expect(result.firmEntitlements).toEqual(["lexis-uk"]);
    expect(result.userEntitlements).toEqual(["westlaw-uk"]);
    // The query is firm-scoped and active-only.
    expect(captured.where).toMatchObject({ firmId: "f", active: true });
  });
});
