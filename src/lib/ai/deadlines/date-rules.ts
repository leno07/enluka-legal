/**
 * Deterministic deadline date calculation (Milestone 3H).
 *
 * The AI model may only EXTRACT candidate obligations and their wording. It never
 * calculates the final legal date. This module does that deterministically from a
 * base (triggering) date plus a relative rule, or from a stated absolute date.
 * Pure and dependency-free; every result records the calendar rule version so a
 * later rule change never silently alters an existing calculation.
 *
 * v1 limitations (documented, not hidden): business-day counting skips Sat/Sun
 * only; it does NOT yet apply court-holiday calendars. Month arithmetic clamps to
 * end-of-month. These are surfaced so a human validator applies legal judgement.
 */
export const CALENDAR_RULE_VERSION = "v1";

export type OffsetUnit = "day" | "business-day" | "week" | "month";
export type OffsetDirection = "after" | "before";

export type RelativeRule = Readonly<{
  amount: number;
  unit: OffsetUnit;
  direction: OffsetDirection;
}>;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Parse a relative expression like "28 days", "14 business days after service",
 * "7 days before the trial", "within 21 days". Returns null if no clear rule.
 */
export function parseRelativeRule(text: string): RelativeRule | null {
  const t = text.toLowerCase();
  const m = t.match(/(\d{1,4})\s*(working|business|clear)?\s*(day|week|month)s?/);
  if (!m) return null;
  const amount = parseInt(m[1], 10);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const businessish = m[2] === "working" || m[2] === "business";
  const base = m[3] as "day" | "week" | "month";
  const unit: OffsetUnit = base === "day" && businessish ? "business-day" : (base as OffsetUnit);
  const direction: OffsetDirection = /\bbefore\b|\bprior to\b/.test(t) ? "before" : "after";
  return { amount, unit, direction };
}

/** Calculate an absolute date from a base date and a relative rule. UTC-based. */
export function calculateDate(base: Date, rule: RelativeRule): Date {
  const sign = rule.direction === "before" ? -1 : 1;
  const amount = sign * rule.amount;

  switch (rule.unit) {
    case "day":
      return new Date(base.getTime() + amount * DAY_MS);
    case "week":
      return new Date(base.getTime() + amount * 7 * DAY_MS);
    case "month":
      return addMonthsUtc(base, amount);
    case "business-day":
      return addBusinessDays(base, amount);
  }
}

function addMonthsUtc(base: Date, months: number): Date {
  const d = new Date(base.getTime());
  const targetMonth = d.getUTCMonth() + months;
  const day = d.getUTCDate();
  const result = new Date(Date.UTC(d.getUTCFullYear(), targetMonth, 1, d.getUTCHours(), d.getUTCMinutes()));
  // Clamp to end of the target month.
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

function isWeekend(d: Date): boolean {
  const day = d.getUTCDay();
  return day === 0 || day === 6;
}

/** Add (or subtract, if negative) N business days, skipping weekends. */
function addBusinessDays(base: Date, days: number): Date {
  const step = days >= 0 ? 1 : -1;
  let remaining = Math.abs(days);
  const d = new Date(base.getTime());
  while (remaining > 0) {
    d.setUTCDate(d.getUTCDate() + step);
    if (!isWeekend(d)) remaining--;
  }
  return d;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;

export type ResolvedDate = Readonly<{
  date: string | null;
  basis: "stated-absolute" | "calculated-from-base" | "unresolved";
  calendarRuleVersion: string;
  note?: string;
}>;

/**
 * Resolve a candidate's due date deterministically. Prefers a stated absolute
 * date; otherwise calculates from a base date plus a parsed relative rule. If it
 * cannot resolve (e.g. an unknown triggering-event date), it returns null with a
 * basis of "unresolved" so a human validator supplies the base.
 */
export function resolveCandidateDate(input: {
  statedDate?: string | null;
  baseDate?: string | null;
  relativeText?: string | null;
}): ResolvedDate {
  if (input.statedDate && ISO_DATE.test(input.statedDate)) {
    return { date: input.statedDate.slice(0, 10), basis: "stated-absolute", calendarRuleVersion: CALENDAR_RULE_VERSION };
  }

  if (input.relativeText && input.baseDate && ISO_DATE.test(input.baseDate)) {
    const rule = parseRelativeRule(input.relativeText);
    if (rule) {
      const base = new Date(`${input.baseDate.slice(0, 10)}T00:00:00Z`);
      const result = calculateDate(base, rule);
      return {
        date: result.toISOString().slice(0, 10),
        basis: "calculated-from-base",
        calendarRuleVersion: CALENDAR_RULE_VERSION,
        note: rule.unit === "business-day" ? "Business days skip weekends only; court holidays not applied." : undefined,
      };
    }
  }

  return {
    date: null,
    basis: "unresolved",
    calendarRuleVersion: CALENDAR_RULE_VERSION,
    note: "No absolute date and no known triggering-event date; a validator must set the base date.",
  };
}
