import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * Static safety checks over the Prisma schema and the additive lifecycle
 * migration (Milestone 2C2B). These run without a database — they assert the
 * intended models/enums/indexes exist and that the migration is non-destructive.
 */
const ROOT = process.cwd();
const schema = readFileSync(join(ROOT, "prisma", "schema.prisma"), "utf8");

const migrationsDir = join(ROOT, "prisma", "migrations");
const lifecycleDir = readdirSync(migrationsDir).find((d) => d.includes("add_document_lifecycle_controls"));
const migration = readFileSync(join(migrationsDir, lifecycleDir!, "migration.sql"), "utf8");
const scanDir = readdirSync(migrationsDir).find((d) => d.includes("add_document_scan_status"));
const scanMigration = readFileSync(join(migrationsDir, scanDir!, "migration.sql"), "utf8");

describe("schema — lifecycle models and enums", () => {
  it("defines the lifecycle enums", () => {
    expect(schema).toContain("enum DocumentVersionStatus");
    expect(schema).toContain("enum RetentionDisposition");
    expect(schema).toContain("enum DocumentShareStatus");
  });

  it("defines the three lifecycle models mapped to snake_case tables", () => {
    expect(schema).toMatch(/model DocumentVersion \{[\s\S]*@@map\("document_versions"\)/);
    expect(schema).toMatch(/model DocumentRetention \{[\s\S]*@@map\("document_retention"\)/);
    expect(schema).toMatch(/model DocumentShare \{[\s\S]*@@map\("document_shares"\)/);
  });

  it("every lifecycle model carries firmId and firm-leading indexes", () => {
    for (const model of ["DocumentVersion", "DocumentRetention", "DocumentShare"]) {
      const block = schema.slice(schema.indexOf(`model ${model} `));
      const body = block.slice(0, block.indexOf("}\n"));
      expect(body).toContain('firmId');
      expect(body).toMatch(/@@index\(\[firmId/);
    }
  });

  it("keeps the share token as a UNIQUE hash and stores no raw token", () => {
    const block = schema.slice(schema.indexOf("model DocumentShare "));
    const body = block.slice(0, block.indexOf("@@map"));
    expect(body).toMatch(/tokenHash\s+String\s+@unique/);
    expect(body).not.toMatch(/\btoken\s+String/); // no raw token column
  });

  it("version numbers are unique per document and cannot overwrite", () => {
    const block = schema.slice(schema.indexOf("model DocumentVersion "));
    const body = block.slice(0, block.indexOf("@@map"));
    expect(body).toMatch(/@@unique\(\[documentId, versionNumber\]\)/);
  });

  it("preserves the existing Document storage fields", () => {
    const block = schema.slice(schema.indexOf("model Document "));
    const body = block.slice(0, block.indexOf("@@map"));
    expect(body).toMatch(/storageKey\s+String/);
    expect(body).toMatch(/bucket\s+String/);
    expect(body).toMatch(/hash\s+String\?/);
  });
});

describe("migration — additive and non-destructive", () => {
  it("creates the new enums, tables and indexes", () => {
    expect(migration).toContain('CREATE TABLE "document_versions"');
    expect(migration).toContain('CREATE TABLE "document_retention"');
    expect(migration).toContain('CREATE TABLE "document_shares"');
    expect(migration).toContain('CREATE UNIQUE INDEX "document_shares_token_hash_key"');
  });

  it("contains NO destructive statements against existing data", () => {
    expect(migration).not.toMatch(/DROP TABLE/i);
    expect(migration).not.toMatch(/DROP COLUMN/i);
    expect(migration).not.toMatch(/TRUNCATE/i);
    // No standalone DELETE/UPDATE data statements (FK "ON DELETE" clauses are allowed).
    expect(migration).not.toMatch(/^\s*DELETE\s+FROM/im);
    expect(migration).not.toMatch(/^\s*UPDATE\s+"/im);
  });

  it("does not alter or drop any existing documents column", () => {
    expect(migration).not.toMatch(/ALTER TABLE "documents"[\s\S]*DROP/i);
  });
});

describe("scan-status migration (Milestone 2D) — additive and safe", () => {
  it("adds the scan enum and columns with a safe default", () => {
    expect(scanMigration).toContain('CREATE TYPE "DocumentScanStatus"');
    expect(scanMigration).toMatch(/ADD COLUMN\s+"scan_status"[\s\S]*DEFAULT 'SKIPPED'/);
    expect(scanMigration).toMatch(/ADD COLUMN\s+"scan_reference"/);
    expect(scanMigration).toMatch(/ADD COLUMN\s+"scanned_at"/);
  });

  it("contains no destructive statements", () => {
    expect(scanMigration).not.toMatch(/DROP TABLE/i);
    expect(scanMigration).not.toMatch(/DROP COLUMN/i);
    expect(scanMigration).not.toMatch(/TRUNCATE/i);
    expect(scanMigration).not.toMatch(/^\s*DELETE\s+FROM/im);
  });

  it("schema keeps scanStatus defaulting to SKIPPED (existing rows remain accessible)", () => {
    const block = schema.slice(schema.indexOf("model DocumentVersion "));
    const body = block.slice(0, block.indexOf("@@map"));
    expect(body).toMatch(/scanStatus\s+DocumentScanStatus\s+@default\(SKIPPED\)/);
  });
});
