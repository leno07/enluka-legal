/**
 * Deterministic conflict search (Milestone 3J).
 *
 * The AI may extract candidate party names from an enquiry. It may NEVER decide
 * that a conflict is cleared. This module deterministically matches extracted
 * names against the firm's existing parties and returns POTENTIAL candidates with
 * a match type and strength for a human to review and clear. Pure and
 * dependency-free; no legal judgement is encoded here.
 */
export type MatchType = "EXACT" | "NORMALISED" | "PARTIAL";

export type ExistingParty = Readonly<{
  id: string;
  kind: "CONTACT" | "MATTER_CLIENT";
  name: string;
  reference?: string;
}>;

export type ConflictHit = Readonly<{
  inputName: string;
  party: ExistingParty;
  matchType: MatchType;
  strength: number; // 0..1
}>;

const STOP_TOKENS = new Set(["ltd", "limited", "llp", "plc", "the", "and", "co", "company", "mr", "mrs", "ms", "dr", "of"]);

/** Normalise a name: lowercase, strip punctuation, drop stop tokens, sort tokens. */
export function normaliseName(name: string): string {
  return tokens(name).join(" ");
}

function tokens(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_TOKENS.has(t))
    .sort();
}

/** Score a match between two names, or null if there is no meaningful overlap. */
export function scoreNameMatch(a: string, b: string): { matchType: MatchType; strength: number } | null {
  const rawA = a.trim().toLowerCase();
  const rawB = b.trim().toLowerCase();
  if (rawA.length === 0 || rawB.length === 0) return null;
  if (rawA === rawB) return { matchType: "EXACT", strength: 1 };

  const ta = tokens(a);
  const tb = tokens(b);
  if (ta.length === 0 || tb.length === 0) return null;

  if (ta.join(" ") === tb.join(" ")) return { matchType: "NORMALISED", strength: 0.95 };

  const setA = new Set(ta);
  const setB = new Set(tb);
  let overlap = 0;
  for (const t of setA) if (setB.has(t)) overlap++;
  if (overlap === 0) return null;

  const union = new Set([...ta, ...tb]).size;
  const jaccard = overlap / union;
  // Require a real overlap (a shared surname alone is a weak-but-reportable signal).
  const strength = Math.min(0.9, 0.45 + jaccard * 0.5);
  return { matchType: "PARTIAL", strength: Number(strength.toFixed(2)) };
}

/**
 * Find potential conflicts: every input name scored against every existing party.
 * Results are POTENTIAL only — a human reviews and clears them. Sorted strongest
 * first, bounded per input name.
 */
export function findConflicts(
  inputNames: readonly string[],
  existing: readonly ExistingParty[],
  perNameLimit = 10,
): ConflictHit[] {
  const hits: ConflictHit[] = [];
  const seenInput = new Set<string>();
  for (const raw of inputNames) {
    const inputName = raw.trim();
    if (!inputName || seenInput.has(inputName.toLowerCase())) continue;
    seenInput.add(inputName.toLowerCase());

    const scored: ConflictHit[] = [];
    for (const party of existing) {
      const s = scoreNameMatch(inputName, party.name);
      if (s) scored.push({ inputName, party, matchType: s.matchType, strength: s.strength });
    }
    scored.sort((x, y) => y.strength - x.strength);
    hits.push(...scored.slice(0, perNameLimit));
  }
  return hits;
}
