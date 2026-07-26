import { addBusinessDays, addDays, isWeekend, nextMonday } from "date-fns";

export type DeadlineRule =
  | { kind: "absolute"; date: Date }
  | { kind: "calendar-days"; anchor: Date; days: number }
  | { kind: "business-days"; anchor: Date; days: number }
  | { kind: "next-business-day"; anchor: Date };

export function calculateDeadline(rule: DeadlineRule): Date {
  if (rule.kind === "absolute") return rule.date;
  if (rule.kind === "calendar-days") return addDays(rule.anchor, rule.days);
  if (rule.kind === "business-days") return addBusinessDays(rule.anchor, rule.days);
  const next = addDays(rule.anchor, 1);
  return isWeekend(next) ? nextMonday(next) : next;
}
