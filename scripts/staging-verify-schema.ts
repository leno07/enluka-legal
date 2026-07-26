/**
 * Milestone 2D-Execution — verify the applied staging schema (Part 6). Connects via
 * the direct URL and checks the expected 2C2B/2D tables, columns, indexes, FKs and
 * the preserved legacy fields. Prints only object names + pass/fail (no secrets).
 */
import { config } from "dotenv";
config({ path: ".env.staging" });
import pg from "pg";

async function main() {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED });
  await client.connect();
  const q = async (sql: string, params: unknown[] = []) => (await client.query(sql, params)).rows;

  const tables = (await q(
    `SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY 1`,
  )).map((r) => r.table_name);
  const need = ["document_versions", "document_retention", "document_shares", "matters", "documents", "contacts", "outbox_events", "processed_events"];
  for (const t of need) console.log(`${need.includes(t) && tables.includes(t) ? "OK " : "MISSING "} table ${t}`);

  const cols = async (t: string) => (await q(
    `SELECT column_name, is_nullable FROM information_schema.columns WHERE table_schema='public' AND table_name=$1`, [t],
  ));
  const dv = await cols("document_versions");
  const has = (rows: {column_name: string}[], c: string) => rows.some((r) => r.column_name === c);
  console.log(`${has(dv, "scan_status") ? "OK " : "MISSING "} document_versions.scan_status`);
  console.log(`${has(dv, "scan_reference") ? "OK " : "MISSING "} document_versions.scan_reference`);
  console.log(`${has(dv, "checksum") ? "OK " : "MISSING "} document_versions.checksum (nullable=${dv.find((r) => r.column_name === "checksum")?.is_nullable})`);

  const m = await cols("matters");
  console.log(`${has(m, "client_name") ? "OK " : "MISSING "} matters.client_name (preserved)`);
  const d = await cols("documents");
  for (const c of ["storage_key", "bucket", "hash"]) console.log(`${has(d, c) ? "OK " : "MISSING "} documents.${c} (preserved)`);

  const idx = (await q(`SELECT indexname FROM pg_indexes WHERE schemaname='public'`)).map((r) => r.indexname);
  const wantIdx = ["document_versions_document_id_version_number_key", "document_shares_token_hash_key"];
  for (const i of wantIdx) console.log(`${idx.includes(i) ? "OK " : "MISSING "} index ${i}`);

  const fks = (await q(
    `SELECT constraint_name FROM information_schema.table_constraints WHERE constraint_type='FOREIGN KEY' AND table_schema='public'`,
  )).map((r) => r.constraint_name);
  console.log(`FK count: ${fks.length} (document_* FKs present: ${fks.filter((f) => f.startsWith("document_")).length})`);

  const applied = (await q(`SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY started_at`)).map((r) => r.migration_name);
  console.log(`migrations applied: ${applied.length} (${applied.join(", ")})`);

  await client.end();
  console.log("verify: done");
}
main().catch((e) => { console.error("verify error:", (e as Error).message); process.exit(1); });
