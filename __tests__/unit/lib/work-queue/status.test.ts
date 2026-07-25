import { describe, it, expect } from "vitest";
import { dueLabel, isOverdue, isDueSoon, derivePriority, compareWorkItems } from "@/lib/work-queue/status";

const now = new Date("2026-07-25T12:00:00Z");
const d = (s: string) => new Date(s);

describe("due-date helpers", () => {
  it("labels overdue, today, tomorrow and future", () => {
    expect(dueLabel(d("2026-07-23T09:00:00Z"), now)).toBe("Overdue by 2 days");
    expect(dueLabel(d("2026-07-24T09:00:00Z"), now)).toBe("Overdue by 1 day");
    expect(dueLabel(d("2026-07-25T23:00:00Z"), now)).toBe("Due today");
    expect(dueLabel(d("2026-07-26T09:00:00Z"), now)).toBe("Due tomorrow");
    expect(dueLabel(d("2026-07-30T09:00:00Z"), now)).toBe("Due in 5 days");
    expect(dueLabel(null, now)).toBeUndefined();
  });

  it("classifies overdue and due-soon", () => {
    expect(isOverdue(d("2026-07-24T09:00:00Z"), now)).toBe(true);
    expect(isOverdue(d("2026-07-26T09:00:00Z"), now)).toBe(false);
    expect(isDueSoon(d("2026-07-28T09:00:00Z"), now)).toBe(true);
    expect(isDueSoon(d("2026-09-01T09:00:00Z"), now)).toBe(false);
  });
});

describe("derivePriority", () => {
  it("escalates for failure/breach/overdue", () => {
    expect(derivePriority({ failed: true })).toBe("critical");
    expect(derivePriority({ breach: true })).toBe("critical");
    expect(derivePriority({ overdue: true })).toBe("critical");
    expect(derivePriority({ dueSoon: true })).toBe("high");
    expect(derivePriority({})).toBe("normal");
  });
});

describe("compareWorkItems", () => {
  it("sorts critical/overdue first, then soonest due", () => {
    const items = [
      { priority: "normal" as const, dueAt: undefined, title: "b" },
      { priority: "critical" as const, dueAt: "2026-08-01", title: "a" },
      { priority: "high" as const, dueAt: "2026-07-26", title: "c" },
    ];
    const sorted = [...items].sort(compareWorkItems).map((i) => i.title);
    expect(sorted).toEqual(["a", "c", "b"]);
  });
});
