import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * SQL safety test for the 3P legal-research migration (s.6). Confirms the migration
 * is purely additive: it creates the expected firm-scoped tables and contains no
 * destructive statement against any existing object.
 */
const MIGRATION = resolve(
  process.cwd(),
  "prisma/migrations/20260731120000_add_legal_research/migration.sql",
);

const EXPECTED_TABLES = [
  "legal_research_queries",
  "legal_research_runs",
  "legal_authority_references",
  "legal_research_results",
  "legal_research_saved_items",
  "legal_research_memos",
  "legal_research_memo_citations",
  "legal_research_reviews",
  "legal_research_provider_entitlements",
  "legal_research_requests",
  "legal_research_audit_events",
];

describe("legal-research migration safety", () => {
  const sql = readFileSync(MIGRATION, "utf8");

  it("creates every expected legal-research table", () => {
    for (const table of EXPECTED_TABLES) {
      expect(sql).toContain(`CREATE TABLE "${table}"`);
    }
  });

  it("contains no destructive statements", () => {
    expect(/DROP\s+TABLE/i.test(sql)).toBe(false);
    expect(/DROP\s+TYPE/i.test(sql)).toBe(false);
    expect(/DROP\s+COLUMN/i.test(sql)).toBe(false);
    expect(/ALTER\s+TABLE[^;]*DROP/i.test(sql)).toBe(false);
    expect(/ALTER\s+COLUMN/i.test(sql)).toBe(false);
    expect(/TRUNCATE/i.test(sql)).toBe(false);
  });

  it("every legal-research table is firm-scoped (has a firm_id column)", () => {
    // Each CREATE TABLE block for our tables must declare firm_id.
    for (const table of EXPECTED_TABLES) {
      const start = sql.indexOf(`CREATE TABLE "${table}"`);
      const end = sql.indexOf(");", start);
      const block = sql.slice(start, end);
      expect(block).toContain("firm_id");
    }
  });
});
