/**
 * Provider-neutral UK sanctions source contract (Milestone 3N, s.7).
 *
 * These types decouple the compliance domain from any particular sanctions data
 * source. A future adapter (e.g. the official UK Sanctions List feed) implements
 * {@link SanctionsSourceAdapter} to fetch, validate and normalise a snapshot into
 * {@link NormalisedSanctionsEntry} records. In 3N only a deterministic FIXTURE
 * adapter exists; no live source is assumed and no public API is presumed.
 *
 * Nothing here stores provider secrets. Snapshots carry provenance and integrity
 * metadata so a stale, partial or poisoned dataset is detectable before use.
 */

export type SanctionsTargetType = "PERSON" | "ORGANISATION" | "VESSEL" | "AIRCRAFT" | "UNKNOWN";

/** A raw retrieved snapshot plus the provenance/integrity metadata (s.7). */
export interface SanctionsSourceSnapshot {
  source: string;
  sourceUrl: string;
  /** ISO time the snapshot was retrieved. */
  retrievedAt: string;
  /** The source's own "last updated" stamp, if published. */
  officialLastUpdated: string | null;
  checksum: string;
  contentType: string; // e.g. "application/xml", "text/csv"
  parserVersion: string;
  schemaVersion: string;
  recordCount: number;
  /** Opaque payload (fixture text in 3N; official XML/CSV in 3O). */
  payload: string;
  /** Reference to the previous snapshot, for change tracking. */
  previousSnapshotId: string | null;
}

export type SnapshotImportStatus = "VALIDATED" | "PARTIAL" | "REJECTED";

/** The outcome of validating a snapshot before it is trusted. */
export interface SanctionsSnapshotValidation {
  valid: boolean;
  importStatus: SnapshotImportStatus;
  /** A stable category when invalid: STALE, PARTIAL_DOWNLOAD, PARSE_FAILURE, CHECKSUM_MISMATCH, EMPTY, DUPLICATE_IDS. */
  errorCategory: string | null;
  issues: readonly string[];
}

/**
 * A single normalised designation. Official Unique IDs and regime designations are
 * preserved separately and NEVER merged by name (s.8). Names are split into
 * official names, aliases, weak aliases and non-Latin names so matching can treat
 * them differently.
 */
export interface NormalisedSanctionsEntry {
  sourceUniqueId: string;
  targetType: SanctionsTargetType;
  officialNames: readonly string[];
  aliases: readonly string[];
  weakAliases: readonly string[];
  nonLatinNames: readonly string[];
  regime: string | null;
  designationSource: string | null;
  sanctionsImposed: string | null;
  designationDate: string | null;
  /** Dates of birth, possibly partial (e.g. "1970" or "1970-05"). */
  datesOfBirth: readonly string[];
  nationalities: readonly string[];
  addresses: readonly string[];
  passports: readonly string[];
  nationalIdentifiers: readonly string[];
  companyRegistrationNumbers: readonly string[];
  associatedOrganisations: readonly string[];
  statementOfReasons: string | null;
  sourceUrl: string | null;
  snapshotDate: string | null;
}

/**
 * A sanctions source. Implementations are provider-neutral: the domain depends on
 * this interface, never on a concrete feed. Fetch/parse/validate are separated so
 * a snapshot can be validated for integrity before it is parsed and used.
 */
export interface SanctionsSourceAdapter {
  readonly sourceKey: string;
  readonly sourceDisplayName: string;
  fetchLatestSnapshot(): Promise<SanctionsSourceSnapshot>;
  parseSnapshot(snapshot: SanctionsSourceSnapshot): Promise<readonly NormalisedSanctionsEntry[]>;
  validateSnapshot(snapshot: SanctionsSourceSnapshot): Promise<SanctionsSnapshotValidation>;
}

/** The screening input we hold about a subject (never raw ID documents). */
export interface SanctionsScreeningInput {
  kind: "PERSON" | "ORGANISATION";
  fullName: string;
  aliases?: readonly string[];
  dateOfBirth?: string | null; // may be partial
  nationality?: string | null;
  countryOfBirth?: string | null;
  addresses?: readonly string[];
  passportNumbers?: readonly string[];
  nationalIdentifiers?: readonly string[];
  organisationRegistrationNumber?: string | null;
}
