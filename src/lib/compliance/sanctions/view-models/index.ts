import type { WorkspaceContext } from "@/lib/workspaces/workspace-context";
import type {
  NormalisedSanctionsEntry,
  SanctionsScreeningInput,
  SanctionsSnapshotValidation,
  SanctionsSourceSnapshot,
} from "../contracts";
import { screenSubject, type SanctionsMatchAssessment, MATCHING_RULES_VERSION } from "../matching";
import { deriveSystemScreeningStatus, type SanctionsScreeningStatus } from "../policies";

/**
 * Sanctions Review Studio view model (Milestone 3N, s.6).
 *
 * Assembles the subject, candidate and decision panels for the reviewer from the
 * screening input, the matched candidates and the source snapshot. It never
 * decides an outcome and never presents a single percentage AS a decision — each
 * candidate carries its matching, contradictory and missing fields, plus a
 * name-similarity signal clearly labelled as a signal. The decision panel offers
 * only the actions the reviewer's capabilities permit; a system/AI clearance is
 * never offered.
 */

export interface SubjectPanel {
  kind: "PERSON" | "ORGANISATION";
  submittedName: string;
  aliases: readonly string[];
  dateOfBirth: string | null;
  nationality: string | null;
  addresses: readonly string[];
  organisationRegistrationNumber: string | null;
  screeningReason: string;
}

export interface CandidatePanel {
  sourceUniqueId: string;
  targetType: string;
  officialName: string;
  regime: string | null;
  designationSource: string | null;
  sanctionsImposed: string | null;
  designationDate: string | null;
  statementOfReasons: string | null;
  sourceUrl: string | null;
  snapshotDate: string | null;
  /** A labelled signal (0..1), never the decision. */
  nameSimilaritySignal: number;
  nameMatchKind: string;
  matchingFields: SanctionsMatchAssessment["matchingFields"];
  contradictoryFields: SanctionsMatchAssessment["contradictoryFields"];
  missingFields: SanctionsMatchAssessment["missingFields"];
}

export interface DecisionPanel {
  /** The decision actions this reviewer may take (capability-gated). */
  availableActions: readonly string[];
  /** Always false: the system/AI never clears or confirms. */
  systemMayDecide: false;
  reasonRequired: true;
}

export interface SnapshotProvenance {
  source: string;
  retrievedAt: string;
  officialLastUpdated: string | null;
  checksum: string;
  recordCount: number;
  importStatus: SanctionsSnapshotValidation["importStatus"];
}

export type SanctionsReviewViewModel =
  | Readonly<{
      entitled: true;
      screeningStatus: SanctionsScreeningStatus;
      matchingRulesVersion: string;
      subject: SubjectPanel;
      candidates: readonly CandidatePanel[];
      decision: DecisionPanel;
      snapshot: SnapshotProvenance;
    }>
  | Readonly<{ entitled: false; reason: string }>;

export function buildSanctionsReviewViewModel(args: {
  context: WorkspaceContext;
  input: SanctionsScreeningInput;
  entries: readonly NormalisedSanctionsEntry[];
  snapshot: SanctionsSourceSnapshot;
  validation: SanctionsSnapshotValidation;
  screeningReason: string;
  stale?: boolean;
}): SanctionsReviewViewModel {
  if (!args.context.has("compliance.reviewSanctions")) {
    return { entitled: false, reason: "You are not authorised to review sanctions candidates." };
  }

  const assessments = screenSubject(args.input, args.entries);
  const screeningStatus = deriveSystemScreeningStatus(args.validation, assessments, { stale: args.stale });

  const availableActions: string[] = [];
  if (args.context.has("compliance.requestInformation")) availableActions.push("REQUEST_MORE_INFORMATION");
  if (args.context.has("compliance.recordDecisions")) {
    availableActions.push("FALSE_POSITIVE", "POTENTIAL_MATCH", "CONFIRMED_MATCH", "CLEARED_NO_MATCH", "FURTHER_INFORMATION_REQUIRED");
  }
  if (args.context.has("compliance.escalateMlro")) availableActions.push("ESCALATED_TO_MLRO");

  const candidates: CandidatePanel[] = assessments.map((a) => {
    const entry = args.entries.find((e) => e.sourceUniqueId === a.sourceUniqueId);
    return {
      sourceUniqueId: a.sourceUniqueId,
      targetType: a.targetType,
      officialName: a.officialName,
      regime: entry?.regime ?? null,
      designationSource: entry?.designationSource ?? null,
      sanctionsImposed: entry?.sanctionsImposed ?? null,
      designationDate: entry?.designationDate ?? null,
      statementOfReasons: entry?.statementOfReasons ?? null,
      sourceUrl: entry?.sourceUrl ?? null,
      snapshotDate: entry?.snapshotDate ?? null,
      nameSimilaritySignal: a.nameSimilarity,
      nameMatchKind: a.nameMatchKind,
      matchingFields: a.matchingFields,
      contradictoryFields: a.contradictoryFields,
      missingFields: a.missingFields,
    };
  });

  return {
    entitled: true,
    screeningStatus,
    matchingRulesVersion: MATCHING_RULES_VERSION,
    subject: {
      kind: args.input.kind,
      submittedName: args.input.fullName,
      aliases: args.input.aliases ?? [],
      dateOfBirth: args.input.dateOfBirth ?? null,
      nationality: args.input.nationality ?? null,
      addresses: args.input.addresses ?? [],
      organisationRegistrationNumber: args.input.organisationRegistrationNumber ?? null,
      screeningReason: args.screeningReason,
    },
    candidates,
    decision: { availableActions, systemMayDecide: false, reasonRequired: true },
    snapshot: {
      source: args.snapshot.source,
      retrievedAt: args.snapshot.retrievedAt,
      officialLastUpdated: args.snapshot.officialLastUpdated,
      checksum: args.snapshot.checksum,
      recordCount: args.snapshot.recordCount,
      importStatus: args.validation.importStatus,
    },
  };
}
