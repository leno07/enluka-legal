import { describe, it, expect } from "vitest";
import { parseRelativeRule, calculateDate, resolveCandidateDate, CALENDAR_RULE_VERSION } from "@/lib/ai/deadlines/date-rules";

describe("parseRelativeRule", () => {
  it("parses plain days", () => {
    expect(parseRelativeRule("28 days")).toEqual({ amount: 28, unit: "day", direction: "after" });
  });
  it("parses business/working days", () => {
    expect(parseRelativeRule("14 working days after service")).toEqual({ amount: 14, unit: "business-day", direction: "after" });
  });
  it("detects 'before'", () => {
    expect(parseRelativeRule("7 days before the trial")).toEqual({ amount: 7, unit: "day", direction: "before" });
  });
  it("parses weeks and months", () => {
    expect(parseRelativeRule("3 weeks")).toEqual({ amount: 3, unit: "week", direction: "after" });
    expect(parseRelativeRule("2 months after")).toEqual({ amount: 2, unit: "month", direction: "after" });
  });
  it("returns null when there is no rule", () => {
    expect(parseRelativeRule("as soon as practicable")).toBeNull();
  });
});

describe("calculateDate", () => {
  const base = new Date("2026-04-01T00:00:00Z"); // Wednesday
  it("adds calendar days", () => {
    expect(calculateDate(base, { amount: 28, unit: "day", direction: "after" }).toISOString().slice(0, 10)).toBe("2026-04-29");
  });
  it("subtracts for 'before'", () => {
    expect(calculateDate(base, { amount: 7, unit: "day", direction: "before" }).toISOString().slice(0, 10)).toBe("2026-03-25");
  });
  it("skips weekends for business days", () => {
    // 3 business days after Wed 1 Apr -> Mon 6 Apr (Thu, Fri, Mon).
    expect(calculateDate(base, { amount: 3, unit: "business-day", direction: "after" }).toISOString().slice(0, 10)).toBe("2026-04-06");
  });
  it("adds months with end-of-month clamping", () => {
    const jan31 = new Date("2026-01-31T00:00:00Z");
    expect(calculateDate(jan31, { amount: 1, unit: "month", direction: "after" }).toISOString().slice(0, 10)).toBe("2026-02-28");
  });
});

describe("resolveCandidateDate", () => {
  it("uses a stated absolute date directly", () => {
    const r = resolveCandidateDate({ statedDate: "2026-04-14" });
    expect(r).toMatchObject({ date: "2026-04-14", basis: "stated-absolute", calendarRuleVersion: CALENDAR_RULE_VERSION });
  });
  it("calculates from a base date and relative rule", () => {
    const r = resolveCandidateDate({ baseDate: "2026-04-01", relativeText: "28 days" });
    expect(r).toMatchObject({ date: "2026-04-29", basis: "calculated-from-base" });
  });
  it("is unresolved when there is neither an absolute date nor a base", () => {
    const r = resolveCandidateDate({ relativeText: "14 days after service" });
    expect(r.date).toBeNull();
    expect(r.basis).toBe("unresolved");
    expect(r.note).toMatch(/validator must set/i);
  });
  it("flags business-day court-holiday limitation", () => {
    const r = resolveCandidateDate({ baseDate: "2026-04-01", relativeText: "5 working days" });
    expect(r.note).toMatch(/court holidays not applied/i);
  });
});
