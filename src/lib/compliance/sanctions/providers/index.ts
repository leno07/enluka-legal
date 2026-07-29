import type {
  NormalisedSanctionsEntry,
  SanctionsSnapshotValidation,
  SanctionsSourceAdapter,
  SanctionsSourceSnapshot,
} from "../contracts";

/**
 * Sanctions source providers (Milestone 3N, s.7).
 *
 * Only a deterministic FIXTURE adapter is implemented in 3N. The data below is
 * entirely FICTIONAL (names like "Ivor Testcase", regime "FICTIONAL REGIME") — no
 * live UK sanctions entries are included, per the milestone stop condition. The
 * future {@link UKSanctionsListFeedAdapter} is defined to prove the contract can
 * consume official machine-readable formats (XML/CSV) in 3O, but it invents no
 * endpoints and throws until then.
 */

/** A small, obviously fictional dataset that exercises the matching architecture. */
const FIXTURE_ENTRIES: readonly NormalisedSanctionsEntry[] = [
  {
    sourceUniqueId: "FIX-0001",
    targetType: "PERSON",
    officialNames: ["Ivor Testcase"],
    aliases: ["I. Testcase", "Ivor T. Case"],
    weakAliases: ["Testy"],
    nonLatinNames: [],
    regime: "FICTIONAL REGIME",
    designationSource: "Enluka Fixture List",
    sanctionsImposed: "Asset freeze (fictional)",
    designationDate: "2024-01-15",
    datesOfBirth: ["1970-05-01"],
    nationalities: ["Fictionland"],
    addresses: ["1 Imaginary Street, Fictionland"],
    passports: ["FIC0001"],
    nationalIdentifiers: [],
    companyRegistrationNumbers: [],
    associatedOrganisations: ["Sample Holdings Ltd"],
    statementOfReasons: "Fictional entry for testing the review workflow only.",
    sourceUrl: null,
    snapshotDate: "2026-07-01",
  },
  {
    sourceUniqueId: "FIX-0002",
    targetType: "ORGANISATION",
    officialNames: ["Sample Holdings Ltd"],
    aliases: ["Sample Holdings"],
    weakAliases: [],
    nonLatinNames: [],
    regime: "FICTIONAL REGIME",
    designationSource: "Enluka Fixture List",
    sanctionsImposed: "Asset freeze (fictional)",
    designationDate: "2024-02-20",
    datesOfBirth: [],
    nationalities: [],
    addresses: ["2 Pretend Avenue, Fictionland"],
    passports: [],
    nationalIdentifiers: [],
    companyRegistrationNumbers: ["FIC12345"],
    associatedOrganisations: [],
    statementOfReasons: "Fictional organisation entry for testing only.",
    sourceUrl: null,
    snapshotDate: "2026-07-01",
  },
  {
    // Same name as FIX-0001 but a different DOB — exercises the contradiction path.
    sourceUniqueId: "FIX-0003",
    targetType: "PERSON",
    officialNames: ["Ivor Testcase"],
    aliases: [],
    weakAliases: [],
    nonLatinNames: [],
    regime: "OTHER FICTIONAL REGIME",
    designationSource: "Enluka Fixture List",
    sanctionsImposed: "Travel ban (fictional)",
    designationDate: "2023-11-01",
    datesOfBirth: ["1985-01-01"],
    nationalities: ["Elsewhere"],
    addresses: [],
    passports: [],
    nationalIdentifiers: [],
    companyRegistrationNumbers: [],
    associatedOrganisations: [],
    statementOfReasons: "Fictional entry with a conflicting date of birth.",
    sourceUrl: null,
    snapshotDate: "2026-07-01",
  },
];

/** A stable, non-cryptographic checksum for fixture integrity demonstration. */
function checksum(payload: string): string {
  let hash = 5381;
  for (let i = 0; i < payload.length; i++) {
    hash = ((hash << 5) + hash + payload.charCodeAt(i)) >>> 0;
  }
  return `djb2-${hash.toString(16)}`;
}

export class FixtureSanctionsSourceAdapter implements SanctionsSourceAdapter {
  readonly sourceKey = "enluka-fixture";
  readonly sourceDisplayName = "Enluka fixture sanctions list (fictional)";

  async fetchLatestSnapshot(): Promise<SanctionsSourceSnapshot> {
    const payload = JSON.stringify(FIXTURE_ENTRIES);
    return {
      source: this.sourceKey,
      sourceUrl: "fixture://enluka/sanctions",
      // Deterministic constant so the fixture is reproducible in tests.
      retrievedAt: "2026-07-01T00:00:00.000Z",
      officialLastUpdated: "2026-07-01T00:00:00.000Z",
      checksum: checksum(payload),
      contentType: "application/json",
      parserVersion: "fixture-v1",
      schemaVersion: "enluka-sanctions-1",
      recordCount: FIXTURE_ENTRIES.length,
      payload,
      previousSnapshotId: null,
    };
  }

  async validateSnapshot(snapshot: SanctionsSourceSnapshot): Promise<SanctionsSnapshotValidation> {
    const issues: string[] = [];
    if (snapshot.checksum !== checksum(snapshot.payload)) {
      return { valid: false, importStatus: "REJECTED", errorCategory: "CHECKSUM_MISMATCH", issues: ["Checksum does not match payload."] };
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(snapshot.payload);
    } catch {
      return { valid: false, importStatus: "REJECTED", errorCategory: "PARSE_FAILURE", issues: ["Payload is not valid JSON."] };
    }
    if (!Array.isArray(parsed)) {
      return { valid: false, importStatus: "REJECTED", errorCategory: "PARSE_FAILURE", issues: ["Payload is not a list of entries."] };
    }
    if (parsed.length === 0) {
      return { valid: false, importStatus: "REJECTED", errorCategory: "EMPTY", issues: ["Snapshot contains no entries."] };
    }
    if (parsed.length !== snapshot.recordCount) {
      issues.push("Declared record count does not match the payload.");
    }
    const ids = new Set<string>();
    for (const e of parsed as NormalisedSanctionsEntry[]) {
      if (ids.has(e.sourceUniqueId)) {
        return { valid: false, importStatus: "REJECTED", errorCategory: "DUPLICATE_IDS", issues: [`Duplicate source id: ${e.sourceUniqueId}`] };
      }
      ids.add(e.sourceUniqueId);
    }
    return { valid: issues.length === 0, importStatus: issues.length === 0 ? "VALIDATED" : "PARTIAL", errorCategory: null, issues };
  }

  async parseSnapshot(snapshot: SanctionsSourceSnapshot): Promise<readonly NormalisedSanctionsEntry[]> {
    const parsed = JSON.parse(snapshot.payload) as NormalisedSanctionsEntry[];
    return parsed;
  }
}

/**
 * Future adapter for the official UK Sanctions List (OFSI consolidated list). It
 * is defined to demonstrate the contract can consume the official machine-readable
 * formats, but it invents no endpoints and performs no live retrieval in 3N.
 * Milestone 3O will implement XML/CSV parsing behind the uk_sanctions_screening
 * flag, after the source, format and refresh cadence are confirmed.
 */
export class UKSanctionsListFeedAdapter implements SanctionsSourceAdapter {
  readonly sourceKey = "uk-sanctions-list";
  readonly sourceDisplayName = "UK Sanctions List (OFSI consolidated)";
  /** Formats this adapter is designed to parse in 3O. */
  static readonly SUPPORTED_CONTENT_TYPES = ["application/xml", "text/csv"] as const;

  private notYet(): never {
    throw new Error(
      "UKSanctionsListFeedAdapter is not implemented in Milestone 3N. Live UK sanctions consumption (XML/CSV) is delivered in 3O behind the uk_sanctions_screening flag.",
    );
  }

  async fetchLatestSnapshot(): Promise<SanctionsSourceSnapshot> {
    return this.notYet();
  }
  async parseSnapshot(): Promise<readonly NormalisedSanctionsEntry[]> {
    return this.notYet();
  }
  async validateSnapshot(): Promise<SanctionsSnapshotValidation> {
    return this.notYet();
  }
}
