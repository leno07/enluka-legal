import { createHash } from "node:crypto";
import type { NormalisedSanctionsEntry } from "../contracts";
import { parseSanctionsCsv, parseSanctionsXml, PARSER_VERSION, SanctionsParseError } from "./parsers";

/**
 * Sanctions ingestion pipeline (Milestone 3O, s.3).
 *
 * The source-agnostic orchestration: validate content type -> checksum -> parse
 * (XML/CSV) -> normalise -> internal consistency -> diff against the previous
 * snapshot -> STAGE. Activation is a SEPARATE, explicit step so an invalid snapshot
 * is never silently activated and the last known good snapshot is retained.
 *
 * Pure and deterministic (no network, no clock) — the network fetch is a separate,
 * guarded step. Failures produce a REJECTED result with a structured error
 * category, never partial silent output.
 */

export const SCHEMA_VERSION = "enluka-sanctions-1";

export type IngestionContentKind = "xml" | "csv";

export interface IngestionInput {
  content: string;
  contentType: string;
  sourceKey: string;
  sourceUrl: string;
  retrievedAt: string;
  officialLastUpdated: string | null;
  /** The previous ACTIVE snapshot's id, for provenance chaining. */
  previousSnapshotId: string | null;
}

export interface DatasetDiff {
  addedIds: string[];
  updatedIds: string[];
  removedIds: string[];
}

export interface StagedSnapshot {
  status: "STAGED" | "REJECTED";
  checksum: string;
  parserVersion: string;
  schemaVersion: string;
  contentType: string;
  recordCount: number;
  errorCategory: string | null;
  issues: string[];
  entries: readonly NormalisedSanctionsEntry[];
  diff: DatasetDiff | null;
}

export function computeChecksum(content: string): string {
  return `sha256-${createHash("sha256").update(content, "utf8").digest("hex")}`;
}

/** Map a content type (or a URL/file extension) to a supported parser kind. */
export function resolveContentKind(contentType: string): IngestionContentKind | null {
  const ct = contentType.trim().toLowerCase();
  if (ct.includes("xml")) return "xml";
  if (ct.includes("csv")) return "csv";
  return null;
}

/** Internal consistency checks over normalised entries. Returns issue messages. */
export function internalConsistency(entries: readonly NormalisedSanctionsEntry[]): string[] {
  const issues: string[] = [];
  const ids = new Set<string>();
  for (const e of entries) {
    if (!e.sourceUniqueId) issues.push("An entry has an empty source Unique ID.");
    if (ids.has(e.sourceUniqueId)) issues.push(`Duplicate source Unique ID: ${e.sourceUniqueId}.`);
    ids.add(e.sourceUniqueId);
    if (e.officialNames.length === 0 && e.aliases.length === 0 && e.nonLatinNames.length === 0) {
      issues.push(`Entry ${e.sourceUniqueId} has no names.`);
    }
  }
  return issues;
}

/** A stable content fingerprint of an entry, to detect updates in a diff. */
function entryFingerprint(e: NormalisedSanctionsEntry): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        e.targetType,
        [...e.officialNames].sort(),
        [...e.aliases].sort(),
        [...e.weakAliases].sort(),
        [...e.nonLatinNames].sort(),
        e.regime,
        [...e.datesOfBirth].sort(),
        [...e.nationalities].sort(),
        [...e.addresses].sort(),
        [...e.passports].sort(),
        [...e.nationalIdentifiers].sort(),
        [...e.companyRegistrationNumbers].sort(),
      ]),
    )
    .digest("hex");
}

/** Diff current entries against the previous snapshot's entries by Unique ID. */
export function diffEntries(
  previous: readonly NormalisedSanctionsEntry[],
  current: readonly NormalisedSanctionsEntry[],
): DatasetDiff {
  const prev = new Map(previous.map((e) => [e.sourceUniqueId, entryFingerprint(e)]));
  const curr = new Map(current.map((e) => [e.sourceUniqueId, entryFingerprint(e)]));
  const addedIds: string[] = [];
  const updatedIds: string[] = [];
  const removedIds: string[] = [];
  for (const [id, fp] of curr) {
    if (!prev.has(id)) addedIds.push(id);
    else if (prev.get(id) !== fp) updatedIds.push(id);
  }
  for (const id of prev.keys()) if (!curr.has(id)) removedIds.push(id);
  return { addedIds: addedIds.sort(), updatedIds: updatedIds.sort(), removedIds: removedIds.sort() };
}

function reject(input: IngestionInput, category: string, issues: string[]): StagedSnapshot {
  return {
    status: "REJECTED",
    checksum: computeChecksum(input.content),
    parserVersion: PARSER_VERSION,
    schemaVersion: SCHEMA_VERSION,
    contentType: input.contentType,
    recordCount: 0,
    errorCategory: category,
    issues,
    entries: [],
    diff: null,
  };
}

/**
 * Validate, parse and stage a snapshot. Never activates. Returns REJECTED (with a
 * structured error category) on any hard failure, so the caller keeps the last
 * known good snapshot active.
 */
export function stageSnapshot(
  input: IngestionInput,
  previousEntries: readonly NormalisedSanctionsEntry[] = [],
): StagedSnapshot {
  const kind = resolveContentKind(input.contentType);
  if (!kind) return reject(input, "UNSUPPORTED_CONTENT_TYPE", [`Unsupported content type: ${input.contentType}.`]);
  if (!input.content || input.content.trim().length === 0) return reject(input, "EMPTY", ["Snapshot content is empty."]);

  let entries: NormalisedSanctionsEntry[];
  try {
    entries = kind === "xml" ? parseSanctionsXml(input.content) : parseSanctionsCsv(input.content);
  } catch (error) {
    if (error instanceof SanctionsParseError) {
      return reject(input, error.category, [error.message]);
    }
    return reject(input, "PARSE_FAILURE", ["Unexpected parse failure."]);
  }

  if (entries.length === 0) return reject(input, "EMPTY", ["No entries parsed."]);

  const issues = internalConsistency(entries);
  if (issues.length > 0) return reject(input, "CONSISTENCY_FAILURE", issues);

  return {
    status: "STAGED",
    checksum: computeChecksum(input.content),
    parserVersion: PARSER_VERSION,
    schemaVersion: SCHEMA_VERSION,
    contentType: input.contentType,
    recordCount: entries.length,
    errorCategory: null,
    issues: [],
    entries,
    diff: diffEntries(previousEntries, entries),
  };
}

export interface ActivationResult {
  activated: boolean;
  reason: string;
}

/**
 * Activate a staged snapshot (atomic step). A REJECTED snapshot can never be
 * activated; the caller keeps the previous snapshot ACTIVE (last known good).
 */
export function activateStagedSnapshot(staged: StagedSnapshot): ActivationResult {
  if (staged.status !== "STAGED") {
    return { activated: false, reason: `Cannot activate a ${staged.status} snapshot; the last known good snapshot is retained.` };
  }
  return { activated: true, reason: "Snapshot activated." };
}
