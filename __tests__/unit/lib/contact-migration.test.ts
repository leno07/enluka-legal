import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Guards the additive Contact migration (Milestone 2C1): intended additions
 * present, nothing destructive, and the legacy clientName retained.
 */
const migrationPath = resolve(
  process.cwd(),
  "prisma/migrations/20260726090000_add_contact_foundation/migration.sql",
);
const schemaPath = resolve(process.cwd(), "prisma/schema.prisma");

const sql = readFileSync(migrationPath, "utf8");
const schema = readFileSync(schemaPath, "utf8");

describe("add_contact_foundation migration", () => {
  it("creates the ContactType enum and contacts table", () => {
    expect(sql).toContain('CREATE TYPE "ContactType"');
    expect(sql).toContain('CREATE TABLE "contacts"');
  });

  it("adds an OPTIONAL client_id to matters (no NOT NULL)", () => {
    expect(sql).toMatch(/ALTER TABLE "matters" ADD COLUMN\s+"client_id" TEXT;/);
    expect(sql).not.toMatch(/"client_id" TEXT NOT NULL/);
  });

  it("adds the intended indexes and foreign keys", () => {
    expect(sql).toContain('"contacts_firm_id_display_name_idx"');
    expect(sql).toContain('"matters_client_id_idx"');
    expect(sql).toContain('"matters_client_id_fkey"');
    expect(sql).toContain('"contacts_firm_id_fkey"');
  });

  it("contains no destructive statements", () => {
    for (const stmt of ["DROP TABLE", "DROP COLUMN", "TRUNCATE", "DELETE FROM"]) {
      expect(sql.toUpperCase()).not.toContain(stmt);
    }
  });

  it("retains the legacy client_name column and keeps client_id optional in the schema", () => {
    expect(schema).toContain('clientName      String       @map("client_name")');
    expect(schema).toMatch(/clientId\s+String\?\s+@map\("client_id"\)/);
  });
});
