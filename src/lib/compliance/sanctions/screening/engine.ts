import type { NormalisedSanctionsEntry, SanctionsScreeningInput } from "../contracts";

/**
 * Deterministic, configurable screening engine (Milestone 3O, s.4).
 *
 * Produces FIELD-LEVEL evidence for each candidate with five explicit states —
 * matched, partially matched, contradictory, missing, not applicable — plus a
 * name-priority score that may order candidates but is NEVER the decision. Fuzzy
 * matching only prioritises; it never confirms. The engine changes no candidate
 * set based on a decision and records the matching-config version so a screening
 * is reproducible. AI may later explain this evidence but cannot alter it.
 *
 * Pure and deterministic (no network, no clock).
 */

export const MATCHING_CONFIG_VERSION = "sanctions-screening-config-v1";

export type FieldEvidenceState =
  | "MATCHED"
  | "PARTIALLY_MATCHED"
  | "CONTRADICTORY"
  | "MISSING"
  | "NOT_APPLICABLE";

export type NameMatchKind = "EXACT" | "ALIAS" | "NORMALISED" | "PARTIAL" | "NONE";

export interface FieldEvidence {
  field: string;
  inputValue: string | null;
  candidateValue: string | null;
  state: FieldEvidenceState;
}

export interface CandidateEvidence {
  sourceUniqueId: string;
  targetType: NormalisedSanctionsEntry["targetType"];
  officialName: string;
  regime: string | null;
  nameMatchKind: NameMatchKind;
  /** A prioritisation SIGNAL (0..1), never a decision. */
  priorityScore: number;
  fields: FieldEvidence[];
  matchingConfigVersion: string;
}

/** Configuration for candidate prioritisation. Thresholds order candidates; they never decide. */
export interface ScreeningConfig {
  /** A candidate is included if its name kind is not NONE OR a strong identifier matches. */
  includeWeakAliasNames: boolean;
  /** Candidates below this priority score are still included but sorted last. */
  lowSignalThreshold: number;
}

export const DEFAULT_SCREENING_CONFIG: ScreeningConfig = {
  includeWeakAliasNames: true,
  lowSignalThreshold: 0.2,
};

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
function similarity(a: string, b: string): number {
  const ta = new Set(tokens(a));
  const tb = new Set(tokens(b));
  if (ta.size === 0 || tb.size === 0) return 0;
  let overlap = 0;
  for (const t of ta) if (tb.has(t)) overlap++;
  return Number((overlap / new Set([...ta, ...tb]).size).toFixed(2));
}

function bestNameMatch(inputNames: readonly string[], entry: NormalisedSanctionsEntry, config: ScreeningConfig): { kind: NameMatchKind; score: number } {
  const officials = entry.officialNames;
  const aliasPool = [...entry.aliases, ...(config.includeWeakAliasNames ? entry.weakAliases : []), ...entry.nonLatinNames];
  let best: { kind: NameMatchKind; score: number } = { kind: "NONE", score: 0 };
  const consider = (kind: NameMatchKind, score: number) => {
    if (score > best.score) best = { kind, score };
  };
  for (const input of inputNames) {
    const raw = input.trim().toLowerCase();
    const norm = normalised(input);
    for (const official of officials) {
      if (official.trim().toLowerCase() === raw) consider("EXACT", 1);
      else if (norm.length > 0 && normalised(official) === norm) consider("NORMALISED", 0.95);
      else {
        const s = similarity(official, input);
        if (s > 0) consider("PARTIAL", s);
      }
    }
    for (const alias of aliasPool) {
      if (alias.trim().toLowerCase() === raw) consider("ALIAS", 0.9);
      else {
        const s = similarity(alias, input);
        if (s > 0) consider("PARTIAL", Math.min(0.85, s));
      }
    }
  }
  return best;
}

/** Compare a single-valued input against candidate values, yielding a 5-state result. */
function evidence(field: string, applicable: boolean, input: string | null | undefined, candidates: readonly string[]): FieldEvidence {
  if (!applicable) return { field, inputValue: input ?? null, candidateValue: null, state: "NOT_APPLICABLE" };
  const normInput = input?.trim().toLowerCase() ?? "";
  if (!normInput || candidates.length === 0) {
    return { field, inputValue: input ?? null, candidateValue: candidates[0] ?? null, state: "MISSING" };
  }
  const cand = candidates.map((c) => c.trim().toLowerCase());
  if (cand.some((c) => c === normInput)) {
    return { field, inputValue: input ?? null, candidateValue: candidates[0], state: "MATCHED" };
  }
  // Partial: one is a prefix of the other (e.g. partial DOB "1970" vs "1970-05-01").
  if (cand.some((c) => c.startsWith(normInput) || normInput.startsWith(c))) {
    return { field, inputValue: input ?? null, candidateValue: candidates.find((c) => c.toLowerCase().startsWith(normInput) || normInput.startsWith(c.toLowerCase())) ?? candidates[0], state: "PARTIALLY_MATCHED" };
  }
  return { field, inputValue: input ?? null, candidateValue: candidates[0], state: "CONTRADICTORY" };
}

function firstOf(values: readonly string[] | undefined): string | null {
  return values && values.length > 0 ? values[0] : null;
}

/** Assess one candidate, or null if it should not be surfaced at all. */
export function assessCandidateEvidence(
  input: SanctionsScreeningInput,
  entry: NormalisedSanctionsEntry,
  config: ScreeningConfig = DEFAULT_SCREENING_CONFIG,
): CandidateEvidence | null {
  const inputNames = [input.fullName, ...(input.aliases ?? [])];
  const name = bestNameMatch(inputNames, entry, config);

  const isPerson = input.kind === "PERSON";
  const fields: FieldEvidence[] = [
    evidence("dateOfBirth", isPerson, input.dateOfBirth, entry.datesOfBirth),
    evidence("nationality", isPerson, input.nationality, entry.nationalities),
    evidence("countryOfBirth", isPerson, input.countryOfBirth, entry.nationalities),
    evidence("passport", isPerson, firstOf(input.passportNumbers), entry.passports),
    evidence("nationalIdentifier", isPerson, firstOf(input.nationalIdentifiers), entry.nationalIdentifiers),
    evidence("registrationNumber", !isPerson, input.organisationRegistrationNumber, entry.companyRegistrationNumbers),
  ];

  const strongIdentifierMatch = fields.some(
    (f) => (f.field === "passport" || f.field === "nationalIdentifier" || f.field === "registrationNumber") && f.state === "MATCHED",
  );
  if (name.kind === "NONE" && !strongIdentifierMatch) return null;

  return {
    sourceUniqueId: entry.sourceUniqueId,
    targetType: entry.targetType,
    officialName: entry.officialNames[0] ?? "(unnamed)",
    regime: entry.regime,
    nameMatchKind: name.kind,
    priorityScore: name.score,
    fields,
    matchingConfigVersion: MATCHING_CONFIG_VERSION,
  };
}

/** Screen a subject against entries; candidates are ordered by the priority signal. */
export function screen(
  input: SanctionsScreeningInput,
  entries: readonly NormalisedSanctionsEntry[],
  config: ScreeningConfig = DEFAULT_SCREENING_CONFIG,
): CandidateEvidence[] {
  const out: CandidateEvidence[] = [];
  for (const entry of entries) {
    const evidenceResult = assessCandidateEvidence(input, entry, config);
    if (evidenceResult) out.push(evidenceResult);
  }
  return out.sort((a, b) => b.priorityScore - a.priorityScore);
}
