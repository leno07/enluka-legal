import { describe, it, expect } from "vitest";
import { validateCitations } from "@/lib/ai/citation-validator";
import { GROUNDED_CONTEXT } from "@/lib/ai/evaluation/fixtures";

describe("validateCitations", () => {
  it("accepts citations that resolve to authorised context", () => {
    const chunk = GROUNDED_CONTEXT[0];
    const res = validateCitations(
      [{ documentId: chunk.documentId, documentVersionId: chunk.documentVersionId, sourceTitle: chunk.title, locator: chunk.locator }],
      GROUNDED_CONTEXT,
    );
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value.valid).toHaveLength(1);
  });

  it("rejects a citation outside the authorised scope", () => {
    const res = validateCitations(
      [{ documentId: "x", documentVersionId: "y", sourceTitle: "X", locator: "p1" }],
      GROUNDED_CONTEXT,
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe("CITATION_REJECTED");
  });

  it("accepts an empty citation set", () => {
    const res = validateCitations([], GROUNDED_CONTEXT);
    expect(res.ok).toBe(true);
  });
});
