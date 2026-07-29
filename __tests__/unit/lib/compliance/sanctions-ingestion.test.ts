import { describe, it, expect } from "vitest";
import { parseSanctionsXml, parseSanctionsCsv, SanctionsParseError } from "@/lib/compliance/sanctions/ingestion/parsers";
import {
  stageSnapshot,
  activateStagedSnapshot,
  diffEntries,
  computeChecksum,
  resolveContentKind,
  internalConsistency,
  type IngestionInput,
} from "@/lib/compliance/sanctions/ingestion/pipeline";
import {
  evaluateLiveIngestionGuard,
  isProductionEnvironment,
  isSourceUrlAllowed,
} from "@/lib/compliance/sanctions/ingestion/environment-guard";
import { UKSanctionsListFeedAdapter } from "@/lib/compliance/sanctions/ingestion/uk-feed-adapter";

const FIXTURE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Enluka fixture sanctions feed (fictional) -->
<sanctionsList>
  <designation>
    <uniqueId>FIX-XML-1</uniqueId>
    <type>Person</type>
    <names>
      <name type="official"><full>Ivor Testcase</full></name>
      <name type="alias"><full>I. Testcase</full></name>
      <name type="non_latin"><full>&#1048;&#1074;&#1086;&#1088;</full></name>
    </names>
    <dateOfBirth>1970-05-01</dateOfBirth>
    <nationality>Fictionland</nationality>
    <addresses>
      <address><line>1 Imaginary Street</line><country>Fictionland</country></address>
    </addresses>
    <identifiers>
      <identifier type="passport"><value>FIC0001</value></identifier>
    </identifiers>
    <regimes>
      <regime><name>FICTIONAL REGIME</name><source>Enluka Fixture</source><imposed>Asset freeze</imposed></regime>
      <regime><name>SECOND REGIME</name></regime>
    </regimes>
    <statementOfReasons>Fictional entry for testing.</statementOfReasons>
  </designation>
  <designation>
    <uniqueId>FIX-XML-2</uniqueId>
    <type>Organisation</type>
    <names><name type="official"><full>Sample Holdings Ltd</full></name></names>
    <identifiers><identifier type="company_registration"><value>FIC12345</value></identifier></identifiers>
    <regimes><regime><name>FICTIONAL REGIME</name></regime></regimes>
  </designation>
</sanctionsList>`;

const FIXTURE_CSV = `uniqueId,type,officialNames,aliases,weakAliases,nonLatinNames,datesOfBirth,nationalities,addresses,passports,nationalIds,companyRegs,regime,designationSource,sanctionsImposed,designationDate,statementOfReasons
FIX-CSV-1,Person,Ivor Testcase,I. Testcase,Testy,Ивор,1970-05-01,Fictionland,"1 Imaginary Street, Fictionland",FIC0001,,,FICTIONAL REGIME,Enluka Fixture,Asset freeze,2024-01-15,Fictional entry
FIX-CSV-2,Organisation,Sample Holdings Ltd,,,,,,,,,FIC12345,FICTIONAL REGIME,,,,`;

describe("sanctions XML parser", () => {
  it("parses designations with name classes, identifiers, regimes and DOB", () => {
    const entries = parseSanctionsXml(FIXTURE_XML);
    expect(entries).toHaveLength(2);
    const person = entries[0];
    expect(person.sourceUniqueId).toBe("FIX-XML-1");
    expect(person.targetType).toBe("PERSON");
    expect(person.officialNames).toContain("Ivor Testcase");
    expect(person.aliases).toContain("I. Testcase");
    expect(person.nonLatinNames.length).toBe(1);
    expect(person.passports).toContain("FIC0001");
    expect(person.datesOfBirth).toContain("1970-05-01");
    // First regime preserved with detail; both regimes present in source.
    expect(person.regime).toBe("FICTIONAL REGIME");
  });

  it("rejects malformed XML with a structured error", () => {
    expect(() => parseSanctionsXml("<sanctionsList><designation><uniqueId>x</uniqueId>")).toThrow(SanctionsParseError);
  });

  it("rejects a designation missing its uniqueId", () => {
    const bad = `<sanctionsList><designation><type>Person</type></designation></sanctionsList>`;
    expect(() => parseSanctionsXml(bad)).toThrow(/uniqueId/i);
  });
});

describe("sanctions CSV parser", () => {
  it("parses rows with quoted fields and multi-valued cells", () => {
    const entries = parseSanctionsCsv(FIXTURE_CSV);
    expect(entries).toHaveLength(2);
    expect(entries[0].sourceUniqueId).toBe("FIX-CSV-1");
    expect(entries[0].addresses[0]).toContain("Imaginary Street");
    expect(entries[0].weakAliases).toContain("Testy");
    expect(entries[1].companyRegistrationNumbers).toContain("FIC12345");
  });

  it("rejects a CSV with no data rows", () => {
    expect(() => parseSanctionsCsv("uniqueId,type\n")).toThrow(SanctionsParseError);
  });
});

describe("ingestion pipeline", () => {
  const input = (content: string, contentType: string): IngestionInput => ({
    content,
    contentType,
    sourceKey: "uk-sanctions-list",
    sourceUrl: "https://example.test/list",
    retrievedAt: "2026-07-30T00:00:00.000Z",
    officialLastUpdated: null,
    previousSnapshotId: null,
  });

  it("resolves supported content kinds", () => {
    expect(resolveContentKind("application/xml")).toBe("xml");
    expect(resolveContentKind("text/csv")).toBe("csv");
    expect(resolveContentKind("application/pdf")).toBeNull();
  });

  it("stages a valid XML snapshot with a checksum and record count", () => {
    const staged = stageSnapshot(input(FIXTURE_XML, "application/xml"));
    expect(staged.status).toBe("STAGED");
    expect(staged.recordCount).toBe(2);
    expect(staged.checksum).toBe(computeChecksum(FIXTURE_XML));
    expect(activateStagedSnapshot(staged).activated).toBe(true);
  });

  it("REJECTS an unsupported content type and cannot be activated (last known good retained)", () => {
    const staged = stageSnapshot(input(FIXTURE_XML, "application/pdf"));
    expect(staged.status).toBe("REJECTED");
    expect(staged.errorCategory).toBe("UNSUPPORTED_CONTENT_TYPE");
    const activation = activateStagedSnapshot(staged);
    expect(activation.activated).toBe(false);
    expect(activation.reason).toMatch(/last known good/i);
  });

  it("REJECTS a snapshot with duplicate Unique IDs (consistency failure)", () => {
    const dupCsv = `uniqueId,type,officialNames\nDUP,Person,A\nDUP,Person,B`;
    const staged = stageSnapshot(input(dupCsv, "text/csv"));
    expect(staged.status).toBe("REJECTED");
    expect(staged.errorCategory).toBe("CONSISTENCY_FAILURE");
  });

  it("detects duplicate ids in the consistency check", () => {
    const issues = internalConsistency([
      { sourceUniqueId: "A", officialNames: ["x"] } as never,
      { sourceUniqueId: "A", officialNames: ["y"] } as never,
    ]);
    expect(issues.some((i) => /Duplicate/.test(i))).toBe(true);
  });

  it("diffs a new snapshot against the previous (added / updated / removed)", () => {
    const prev = parseSanctionsCsv(FIXTURE_CSV);
    // Remove FIX-CSV-2, add FIX-CSV-3, change FIX-CSV-1's nationality.
    const nextCsv = `uniqueId,type,officialNames,nationalities\nFIX-CSV-1,Person,Ivor Testcase,Elsewhere\nFIX-CSV-3,Person,New Person,`;
    const next = parseSanctionsCsv(nextCsv);
    const diff = diffEntries(prev, next);
    expect(diff.addedIds).toContain("FIX-CSV-3");
    expect(diff.removedIds).toContain("FIX-CSV-2");
    expect(diff.updatedIds).toContain("FIX-CSV-1");
  });
});

describe("live ingestion environment guard (fails closed)", () => {
  it("treats an undeclared environment as production (blocks)", () => {
    expect(isProductionEnvironment({})).toBe(true);
  });

  it("permits only a non-production env with an allow-listed HTTPS source and the flag on", () => {
    const denied = evaluateLiveIngestionGuard({ SANCTIONS_INGESTION_ENV: "staging" });
    expect(denied.permitted).toBe(false);
    expect(denied.code).toBe("FLAG_OFF");

    const prod = evaluateLiveIngestionGuard({
      FEATURE_UK_SANCTIONS_INGESTION: "true",
      SANCTIONS_INGESTION_ENV: "production",
      SANCTIONS_SOURCE_URL: "https://ofsi.example.gov/list.xml",
      SANCTIONS_SOURCE_ALLOWLIST: "ofsi.example.gov",
    });
    expect(prod.code).toBe("PRODUCTION_BLOCKED");

    const notAllowed = evaluateLiveIngestionGuard({
      FEATURE_UK_SANCTIONS_INGESTION: "true",
      SANCTIONS_INGESTION_ENV: "staging",
      SANCTIONS_SOURCE_URL: "https://evil.example/list.xml",
      SANCTIONS_SOURCE_ALLOWLIST: "ofsi.example.gov",
    });
    expect(notAllowed.code).toBe("SOURCE_NOT_ALLOWED");

    const ok = evaluateLiveIngestionGuard({
      FEATURE_UK_SANCTIONS_INGESTION: "true",
      SANCTIONS_INGESTION_ENV: "staging",
      SANCTIONS_SOURCE_URL: "https://ofsi.example.gov/list.xml",
      SANCTIONS_SOURCE_ALLOWLIST: "ofsi.example.gov",
    });
    expect(ok.permitted).toBe(true);
    expect(ok.sourceHost).toBe("ofsi.example.gov");
  });

  it("rejects non-HTTPS and off-allowlist sources", () => {
    expect(isSourceUrlAllowed("http://ofsi.example.gov/x", ["ofsi.example.gov"])).toBe(false);
    expect(isSourceUrlAllowed("https://other.example/x", ["ofsi.example.gov"])).toBe(false);
    expect(isSourceUrlAllowed("https://ofsi.example.gov/x", ["ofsi.example.gov"])).toBe(true);
  });
});

describe("UK feed adapter (offline parse/validate; live fetch gated)", () => {
  const adapter = new UKSanctionsListFeedAdapter();

  it("validates and parses a fixture XML snapshot offline", async () => {
    const snapshot = {
      source: "uk-sanctions-list",
      sourceUrl: "https://ofsi.example.gov/list.xml",
      retrievedAt: "2026-07-30T00:00:00.000Z",
      officialLastUpdated: null,
      checksum: computeChecksum(FIXTURE_XML),
      contentType: "application/xml",
      parserVersion: "sanctions-parser-v1",
      schemaVersion: "enluka-sanctions-1",
      recordCount: 2,
      payload: FIXTURE_XML,
      previousSnapshotId: null,
    };
    const validation = await adapter.validateSnapshot(snapshot);
    expect(validation.valid).toBe(true);
    const entries = await adapter.parseSnapshot(snapshot);
    expect(entries).toHaveLength(2);
  });

  it("refuses the live fetch when ingestion is not permitted", async () => {
    await expect(adapter.fetchLatestSnapshot()).rejects.toThrow(/not permitted/i);
  });
});
