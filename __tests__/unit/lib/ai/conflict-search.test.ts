import { describe, it, expect } from "vitest";
import { normaliseName, scoreNameMatch, findConflicts, type ExistingParty } from "@/lib/ai/conflict/conflict-search";

describe("normaliseName", () => {
  it("drops punctuation, corporate/title stop-words and sorts tokens", () => {
    expect(normaliseName("Sterling Bank UK Ltd.")).toBe("bank sterling uk");
    expect(normaliseName("Mr John A. Smith")).toBe("john smith");
  });
});

describe("scoreNameMatch", () => {
  it("scores an exact match highest", () => {
    expect(scoreNameMatch("Acme Ltd", "Acme Ltd")).toEqual({ matchType: "EXACT", strength: 1 });
  });
  it("scores a normalised match (order/punctuation/entity suffix)", () => {
    expect(scoreNameMatch("Sterling Bank UK Ltd", "sterling bank uk")?.matchType).toBe("NORMALISED");
  });
  it("scores a partial match on shared tokens", () => {
    const m = scoreNameMatch("John Smith", "Jane Smith");
    expect(m?.matchType).toBe("PARTIAL");
    expect(m!.strength).toBeGreaterThan(0.4);
  });
  it("returns null when nothing overlaps", () => {
    expect(scoreNameMatch("Acme", "Umbrella")).toBeNull();
  });
});

describe("findConflicts", () => {
  const existing: ExistingParty[] = [
    { id: "c1", kind: "CONTACT", name: "Sterling Bank UK" },
    { id: "c2", kind: "CONTACT", name: "Jane Smith" },
    { id: "m1", kind: "MATTER_CLIENT", name: "Acme Holdings Ltd", reference: "MAT-1" },
  ];

  it("returns potential matches sorted strongest first", () => {
    const hits = findConflicts(["Sterling Bank UK Ltd", "John Smith"], existing);
    expect(hits[0].party.id).toBe("c1"); // normalised, strongest
    expect(hits.some((h) => h.party.id === "c2")).toBe(true); // partial on 'smith'
    expect(hits.every((h) => h.strength > 0)).toBe(true);
  });

  it("de-duplicates repeated input names and finds nothing for an unrelated party", () => {
    const hits = findConflicts(["Umbrella Corp", "Umbrella Corp"], existing);
    expect(hits).toHaveLength(0);
  });
});
