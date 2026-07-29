import type { NormalisedSanctionsEntry, SanctionsScreeningInput } from "../contracts";

/**
 * Sanctions matching architecture (Milestone 3N, s.8).
 *
 * PURE and fixture-based. Produces, for each candidate entry, an explicit account
 * of which fields MATCH, which CONTRADICT and which are MISSING — never a single
 * unexplained percentage used as a decision. A name-similarity score is provided
 * only as a signal for a human; fuzzy similarity is never proof, and targets are
 * never merged by name alone. Each candidate keeps its own official Unique ID and
 * regime. Missing data is treated as distinct from contradictory data. Every
 * assessment records the matching-rules version.
 *
 * This module decides NOTHING: it prepares evidence for the Sanctions Review
 * Studio, where an authorised human records the decision.
 */

export const MATCHING_RULES_VERSION = "sanctions-matching-v1";

export type FieldState = "MATCH" | "CONTRADICTION" | "MISSING";
export type NameMatchKind = "EXACT" | "ALIAS" | "NORMALISED" | "PARTIAL" | "NONE";

export interface FieldAssessment {
  field: string;
  input: string | null;
  candidate: string | null;
  state: FieldState;
}

export interface SanctionsMatchAssessment {
  sourceUniqueId: string;
  targetType: NormalisedSanctionsEntry["targetType"];
  officialName: string;
  /** A 0..1 SIGNAL for a human, never a decision. */
  nameSimilarity: number;
  nameMatchKind: NameMatchKind;
  matchingFields: FieldAssessment[];
  contradictoryFields: FieldAssessment[];
  missingFields: FieldAssessment[];
  matchingRulesVersion: string;
}

const STOP = new Set(["ltd", "limited", "llp", "plc", "the", "and", "co", "company", "mr", "mrs", "ms", "dr", "of", "al", "el"]);

function tokens(name: string): string[] {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP.has(t));
}

function normalised(name: string): string {
  return [...tokens(name)].sort().join(" ");
}

/** Jaccard token similarity (a signal only). */
function similarity(a: string, b: string): number {
  const ta = new Set(tokens(a));
  const tb = new Set(tokens(b));
  if (ta.size === 0 || tb.size === 0) return 0;
  let overlap = 0;
  for (const t of ta) if (tb.has(t)) overlap++;
  const union = new Set([...ta, ...tb]).size;
  return Number((overlap / union).toFixed(2));
}

function bestNameMatch(inputName: string, entry: NormalisedSanctionsEntry): { kind: NameMatchKind; score: number } {
  const inputRaw = inputName.trim().toLowerCase();
  const inputNorm = normalised(inputName);
  const officials = entry.officialNames;
  const aliases = [...entry.aliases, ...entry.weakAliases];

  let best: { kind: NameMatchKind; score: number } = { kind: "NONE", score: 0 };
  const consider = (kind: NameMatchKind, score: number) => {
    if (score > best.score || (score === best.score && kind === "EXACT")) best = { kind, score };
  };

  for (const official of officials) {
    if (official.trim().toLowerCase() === inputRaw) consider("EXACT", 1);
    else if (normalised(official) === inputNorm && inputNorm.length > 0) consider("NORMALISED", 0.95);
    else {
      const sim = similarity(official, inputName);
      if (sim > 0) consider("PARTIAL", sim);
    }
  }
  for (const alias of aliases) {
    if (alias.trim().toLowerCase() === inputRaw) consider("ALIAS", 0.9);
    else {
      const sim = similarity(alias, inputName);
      if (sim > 0) consider("PARTIAL", Math.min(0.85, sim));
    }
  }
  return best;
}

function assessField(field: string, input: string | null | undefined, candidateValues: readonly string[]): FieldAssessment {
  const normInput = input?.trim().toLowerCase() ?? "";
  if (!normInput) {
    return { field, input: null, candidate: candidateValues[0] ?? null, state: "MISSING" };
  }
  if (candidateValues.length === 0) {
    return { field, input: input ?? null, candidate: null, state: "MISSING" };
  }
  const cand = candidateValues.map((v) => v.trim().toLowerCase());
  // Partial-date tolerance: "1970" matches "1970-05-01".
  const match = cand.some((c) => c === normInput || c.startsWith(normInput) || normInput.startsWith(c));
  return {
    field,
    input: input ?? null,
    candidate: candidateValues[0] ?? null,
    state: match ? "MATCH" : "CONTRADICTION",
  };
}

/**
 * Assess one candidate entry against the screening input. Returns null when there
 * is no name signal AND no strong identifier match (so unrelated entries are not
 * surfaced). A returned assessment is always for HUMAN review.
 */
export function assessCandidate(
  input: SanctionsScreeningInput,
  entry: NormalisedSanctionsEntry,
): SanctionsMatchAssessment | null {
  const inputNames = [input.fullName, ...(input.aliases ?? [])];
  let name: { kind: NameMatchKind; score: number } = { kind: "NONE", score: 0 };
  for (const n of inputNames) {
    const candidate = bestNameMatch(n, entry);
    if (candidate.score > name.score) name = candidate;
  }

  const fields: FieldAssessment[] = [];
  if (input.kind === "PERSON") {
    fields.push(assessField("dateOfBirth", input.dateOfBirth, entry.datesOfBirth));
    fields.push(assessField("nationality", input.nationality, entry.nationalities));
    fields.push(assessField("countryOfBirth", input.countryOfBirth, entry.nationalities));
    fields.push(assessField("passport", firstOf(input.passportNumbers), entry.passports));
    fields.push(assessField("nationalIdentifier", firstOf(input.nationalIdentifiers), entry.nationalIdentifiers));
  } else {
    fields.push(assessField("registrationNumber", input.organisationRegistrationNumber, entry.companyRegistrationNumbers));
  }

  const strongIdentifierMatch = fields.some(
    (f) => (f.field === "passport" || f.field === "nationalIdentifier" || f.field === "registrationNumber") && f.state === "MATCH",
  );

  // No name signal and no strong identifier => not a candidate at all.
  if (name.kind === "NONE" && !strongIdentifierMatch) return null;

  return {
    sourceUniqueId: entry.sourceUniqueId,
    targetType: entry.targetType,
    officialName: entry.officialNames[0] ?? "(unnamed)",
    nameSimilarity: name.score,
    nameMatchKind: name.kind,
    matchingFields: fields.filter((f) => f.state === "MATCH"),
    contradictoryFields: fields.filter((f) => f.state === "CONTRADICTION"),
    missingFields: fields.filter((f) => f.state === "MISSING"),
    matchingRulesVersion: MATCHING_RULES_VERSION,
  };
}

/**
 * Screen a subject against a set of entries. Each entry is assessed independently
 * and kept separate (its own Unique ID and regime); nothing is merged by name.
 * Sorted by name-similarity signal, strongest first, for the reviewer's list.
 */
export function screenSubject(
  input: SanctionsScreeningInput,
  entries: readonly NormalisedSanctionsEntry[],
): SanctionsMatchAssessment[] {
  const out: SanctionsMatchAssessment[] = [];
  for (const entry of entries) {
    const assessment = assessCandidate(input, entry);
    if (assessment) out.push(assessment);
  }
  return out.sort((a, b) => b.nameSimilarity - a.nameSimilarity);
}

function firstOf(values: readonly string[] | undefined): string | null {
  return values && values.length > 0 ? values[0] : null;
}
