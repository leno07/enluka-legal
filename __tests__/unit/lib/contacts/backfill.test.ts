import { describe, it, expect } from "vitest";
import {
  planMatterContacts,
  parseBackfillArgs,
  BackfillArgError,
  type LegacyMatter,
} from "@/lib/contacts/backfill";

const m = (id: string, clientName: string, clientId: string | null = null): LegacyMatter => ({
  id,
  clientName,
  clientId,
});

describe("planMatterContacts", () => {
  it("proposes one candidate per distinct name and links unambiguous ones", () => {
    const plan = planMatterContacts([
      m("1", "Aldgate Holdings"),
      m("2", "Renforth Ltd"),
    ]);
    expect(plan.uniqueLegacyNames).toBe(2);
    expect(plan.proposals).toHaveLength(2);
    expect(plan.linksProposed).toBe(2); // both single-matter → unambiguous
    expect(plan.ambiguousGroups).toBe(0);
  });

  it("flags a name spanning multiple matters as ambiguous and does NOT auto-link", () => {
    const plan = planMatterContacts([
      m("1", "Smith"),
      m("2", "Smith"),
      m("3", "Jones"),
    ]);
    const smith = plan.proposals.find((p) => p.displayName === "Smith")!;
    expect(smith.ambiguous).toBe(true);
    expect(smith.matterIds).toEqual(["1", "2"]);
    expect(plan.ambiguousGroups).toBe(1);
    expect(plan.linksProposed).toBe(1); // only Jones (unambiguous)
  });

  it("does not merge different strings even if similar", () => {
    const plan = planMatterContacts([
      m("1", "Aldgate Holdings"),
      m("2", "Aldgate Holdings Ltd"),
    ]);
    expect(plan.uniqueLegacyNames).toBe(2);
  });

  it("skips already-linked matters (restartable/idempotent)", () => {
    const plan = planMatterContacts([
      m("1", "Aldgate", "contact-x"),
      m("2", "Renforth"),
    ]);
    expect(plan.alreadyLinked).toBe(1);
    expect(plan.proposals).toHaveLength(1);
  });

  it("skips empty/whitespace names rather than guessing", () => {
    const plan = planMatterContacts([m("1", "   "), m("2", "Real Co")]);
    expect(plan.skippedEmptyName).toBe(1);
    expect(plan.uniqueLegacyNames).toBe(1);
  });
});

describe("parseBackfillArgs", () => {
  it("defaults to dry-run and requires a firm id", () => {
    const args = parseBackfillArgs(["--firm-id=firm-a"]);
    expect(args.dryRun).toBe(true);
    expect(args.firmId).toBe("firm-a");
    expect(args.limit).toBe(500);
  });

  it("throws when no firm id is supplied", () => {
    expect(() => parseBackfillArgs(["--dry-run"])).toThrow(BackfillArgError);
  });

  it("supports --apply and bounds the limit", () => {
    const args = parseBackfillArgs(["--apply", "--firm-id=firm-a", "--limit=99999"]);
    expect(args.dryRun).toBe(false);
    expect(args.limit).toBe(5000);
  });
});
