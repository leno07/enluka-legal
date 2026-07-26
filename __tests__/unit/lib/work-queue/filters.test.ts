import { describe, it, expect } from "vitest";
import { parseWorkQueueFilters } from "@/lib/work-queue/filters";

const p = (s: string) => parseWorkQueueFilters(new URLSearchParams(s));

describe("parseWorkQueueFilters", () => {
  it("defaults to my-work with a bounded limit", () => {
    const f = p("");
    expect(f.view).toBe("my-work");
    expect(f.priority).toBeUndefined();
    expect(f.limit).toBe(50);
  });

  it("accepts valid values and rejects unknown ones safely", () => {
    expect(p("view=overdue").view).toBe("overdue");
    expect(p("view=nonsense").view).toBe("my-work");
    expect(p("priority=critical").priority).toBe("critical");
    expect(p("priority=exploding").priority).toBeUndefined();
  });

  it("never reads firmId from params", () => {
    const f = parseWorkQueueFilters(new URLSearchParams("firmId=firm-b&view=overdue"));
    expect(JSON.stringify(f)).not.toContain("firm-b");
    expect("firmId" in (f as unknown as Record<string, unknown>)).toBe(false);
  });

  it("bounds the limit and caps search length", () => {
    expect(p("limit=9999").limit).toBe(100);
    expect(p("limit=-3").limit).toBe(50);
    expect(p(`search=${"x".repeat(200)}`).search).toBeUndefined();
    expect(p("search=aldgate").search).toBe("aldgate");
  });
});
