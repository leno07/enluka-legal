import { describe, it, expect } from "vitest";
import { parseDocumentFilters } from "@/lib/document-workspace/filters";

const p = (s: string) => parseDocumentFilters(new URLSearchParams(s));

describe("parseDocumentFilters", () => {
  it("defaults to page 1 with a bounded page size", () => {
    const f = p("");
    expect(f.page).toBe(1);
    expect(f.pageSize).toBe(25);
    expect(f.query).toBeUndefined();
  });

  it("validates type against the category allow-list", () => {
    expect(p("type=EVIDENCE").documentType).toBe("EVIDENCE");
    expect(p("type=SOMETHING").documentType).toBeUndefined();
  });

  it("bounds page size and caps search length", () => {
    expect(p("pageSize=9999").pageSize).toBe(100);
    expect(p(`query=${"x".repeat(200)}`).query).toBeUndefined();
    expect(p("query=order").query).toBe("order");
  });

  it("never reads firmId from params", () => {
    const f = parseDocumentFilters(new URLSearchParams("firmId=firm-b&type=EVIDENCE"));
    expect(JSON.stringify(f)).not.toContain("firm-b");
  });
});
