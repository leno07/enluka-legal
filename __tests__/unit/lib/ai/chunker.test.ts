import { describe, it, expect } from "vitest";
import { chunkText, estimateTokens } from "@/lib/ai/retrieval/chunker";

describe("chunkText", () => {
  it("returns no chunks for empty text", () => {
    expect(chunkText("")).toHaveLength(0);
    expect(chunkText("   \n  ")).toHaveLength(0);
  });

  it("keeps small text as a single chunk with a stable locator", () => {
    const chunks = chunkText("A short paragraph about a matter.");
    expect(chunks).toHaveLength(1);
    expect(chunks[0].locator).toBe("chunk-1");
    expect(chunks[0].ordinal).toBe(0);
  });

  it("packs multiple paragraphs and bounds chunk size", () => {
    const para = "Sentence about the case. ".repeat(30);
    const text = [para, para, para].join("\n\n");
    const chunks = chunkText(text, { maxChars: 400 });
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(c.text.length).toBeLessThanOrEqual(600);
    // Locators are sequential and unique.
    expect(new Set(chunks.map((c) => c.locator)).size).toBe(chunks.length);
  });

  it("hard-splits an oversized single paragraph", () => {
    const huge = "word ".repeat(2000);
    const chunks = chunkText(huge, { maxChars: 500 });
    expect(chunks.length).toBeGreaterThan(3);
  });

  it("estimates tokens roughly by length", () => {
    expect(estimateTokens("")).toBe(1);
    expect(estimateTokens("abcd".repeat(10))).toBe(10);
  });
});
