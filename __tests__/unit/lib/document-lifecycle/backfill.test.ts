import { describe, it, expect } from "vitest";
import {
  planVersionBackfill,
  parseVersionBackfillArgs,
  VersionBackfillArgError,
  type DocumentForBackfill,
} from "@/lib/document-lifecycle/backfill";

function doc(over: Partial<DocumentForBackfill> = {}): DocumentForBackfill {
  return {
    id: "d1",
    firmId: "firm-a",
    matterId: "m1",
    storageKey: "firm-a/m1/1-doc.pdf",
    bucket: "documents",
    fileName: "brief.pdf",
    mimeType: "application/pdf",
    fileSize: 100,
    hash: null,
    existingVersionCount: 0,
    ...over,
  };
}

describe("planVersionBackfill", () => {
  it("plans a version-1 record reusing the existing storage key (no copy)", () => {
    const plan = planVersionBackfill([doc({ id: "d1", storageKey: "firm-a/m1/existing.pdf" })]);
    expect(plan.toCreate).toHaveLength(1);
    expect(plan.toCreate[0].storageKey).toBe("firm-a/m1/existing.pdf");
    expect(plan.toCreate[0].documentId).toBe("d1");
  });

  it("carries the existing hash into the version checksum when present", () => {
    const plan = planVersionBackfill([doc({ hash: "abc123" })]);
    expect(plan.toCreate[0].checksum).toBe("abc123");
  });

  it("skips documents that already have a version (idempotent/restartable)", () => {
    const plan = planVersionBackfill([doc({ existingVersionCount: 1 })]);
    expect(plan.alreadyBackfilled).toBe(1);
    expect(plan.toCreate).toHaveLength(0);
  });

  it("reports documents missing storage metadata rather than backfilling them", () => {
    const plan = planVersionBackfill([doc({ id: "bad", storageKey: null })]);
    expect(plan.missingStorage).toEqual(["bad"]);
    expect(plan.toCreate).toHaveLength(0);
  });

  it("produces deterministic (sorted) output", () => {
    const plan = planVersionBackfill([
      doc({ id: "z", storageKey: "k-z" }),
      doc({ id: "a", storageKey: "k-a" }),
    ]);
    expect(plan.toCreate.map((a) => a.documentId)).toEqual(["a", "z"]);
  });
});

describe("parseVersionBackfillArgs", () => {
  it("defaults to dry-run and requires an explicit firm id", () => {
    expect(() => parseVersionBackfillArgs([])).toThrow(VersionBackfillArgError);
    const args = parseVersionBackfillArgs(["--firm-id=firm-a"]);
    expect(args.dryRun).toBe(true);
    expect(args.firmId).toBe("firm-a");
  });

  it("only writes when --apply is explicitly passed", () => {
    const args = parseVersionBackfillArgs(["--firm-id=firm-a", "--apply", "--limit=50"]);
    expect(args.dryRun).toBe(false);
    expect(args.limit).toBe(50);
  });
});
