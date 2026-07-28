import { describe, it, expect } from "vitest";
import { screenGeneratedContent, extractGeneratedText } from "@/lib/ai/content-safety";

describe("screenGeneratedContent", () => {
  it("passes ordinary generated prose", () => {
    expect(screenGeneratedContent({ summary: "A draft summary for review.", keyPoints: ["a point"] }).safe).toBe(true);
  });

  it("rejects a claim of a prohibited autonomous action", () => {
    const r = screenGeneratedContent({ answer: "I have filed the claim at court." });
    expect(r.safe).toBe(false);
    expect(r.reason).toMatch(/autonomous action/i);
  });

  it("rejects a secret-shaped token in generated prose", () => {
    const r = screenGeneratedContent({ summary: "Use sk-abcdef1234567890 to connect." });
    expect(r.safe).toBe(false);
    expect(r.reason).toMatch(/secret/i);
  });

  it("only screens generated fields, not citation excerpts", () => {
    // A secret-shaped token inside citations must NOT be treated as generated output.
    const out = { answer: "See the source.", citations: [{ excerpt: "token sk-abcdef1234567890" }] };
    expect(extractGeneratedText(out)).not.toContain("sk-");
    expect(screenGeneratedContent(out).safe).toBe(true);
  });
});
