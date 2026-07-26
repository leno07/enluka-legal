import { describe, it, expect } from "vitest";
import {
  diffLines,
  buildVersionComparison,
  isTextComparable,
  type VersionMetaForCompare,
} from "@/lib/document-lifecycle/comparison";

function meta(over: Partial<VersionMetaForCompare> = {}): VersionMetaForCompare {
  return {
    versionNumber: 1,
    originalFileName: "note.txt",
    mimeType: "text/plain",
    sizeBytes: 100,
    createdAt: new Date("2026-07-01"),
    uploadedBy: "Ada Counsel",
    checksum: null,
    ...over,
  };
}

describe("isTextComparable", () => {
  it("supports plain text and markdown only", () => {
    expect(isTextComparable("text/plain")).toBe(true);
    expect(isTextComparable("text/markdown")).toBe(true);
    expect(isTextComparable("application/pdf")).toBe(false);
    expect(isTextComparable("application/vnd.openxmlformats-officedocument.wordprocessingml.document")).toBe(false);
  });
});

describe("diffLines", () => {
  it("labels added, removed and unchanged lines", () => {
    const d = diffLines("a\nb\nc", "a\nc\nd");
    expect(d).toEqual([
      { kind: "unchanged", text: "a" },
      { kind: "removed", text: "b" },
      { kind: "unchanged", text: "c" },
      { kind: "added", text: "d" },
    ]);
  });
});

describe("buildVersionComparison", () => {
  it("always provides metadata rows and marks changed fields", () => {
    const vm = buildVersionComparison("doc1", meta({ versionNumber: 1, sizeBytes: 100 }), meta({ versionNumber: 2, sizeBytes: 200 }));
    const size = vm.metadata.find((r) => r.field === "Size");
    expect(size?.changed).toBe(true);
    const uploader = vm.metadata.find((r) => r.field === "Uploaded by");
    expect(uploader?.changed).toBe(false);
  });

  it("compares checksums only when both are present", () => {
    const same = buildVersionComparison("d", meta({ checksum: "x" }), meta({ checksum: "x" }));
    expect(same.checksumComparable).toBe(true);
    expect(same.checksumMatch).toBe(true);
    const missing = buildVersionComparison("d", meta({ checksum: null }), meta({ checksum: "x" }));
    expect(missing.checksumComparable).toBe(false);
    expect(missing.checksumMatch).toBeUndefined();
  });

  it("returns a text diff for supported formats when content is supplied", () => {
    const vm = buildVersionComparison("d", meta(), meta({ versionNumber: 2 }), { base: "one\ntwo", compare: "one\nthree" });
    expect(vm.textComparison.supported).toBe(true);
    if (vm.textComparison.supported) {
      expect(vm.textComparison.lines.some((l) => l.kind === "added" && l.text === "three")).toBe(true);
    }
  });

  it("reports unavailable for unsupported formats (no OCR, no claim)", () => {
    const vm = buildVersionComparison(
      "d",
      meta({ mimeType: "application/pdf" }),
      meta({ mimeType: "application/pdf", versionNumber: 2 }),
    );
    expect(vm.textComparison.supported).toBe(false);
    if (!vm.textComparison.supported) {
      expect(vm.textComparison.reason).toMatch(/unavailable/i);
    }
  });

  it("returns inert diff text (no active markup) so rendering can escape it", () => {
    const evil = "<script>alert(1)</script>";
    const vm = buildVersionComparison("d", meta(), meta({ versionNumber: 2 }), { base: "", compare: evil });
    // The service returns the raw string as data; it performs no HTML rendering.
    if (vm.textComparison.supported) {
      const added = vm.textComparison.lines.find((l) => l.kind === "added");
      expect(added?.text).toBe(evil); // preserved verbatim as inert text
    }
  });
});
