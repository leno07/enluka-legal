/**
 * Demo augmentation seed — adds a richer, sales-ready dataset on top of the base
 * seed for firm `demo-firm-001` (matters, clients, work-queue items, documents with
 * real object uploads). Idempotent: guarded by a marker matter. Run against the
 * demo/staging database ONLY (never production).
 *
 *   node -e "require('dotenv').config({path:'.env.staging'}); require('child_process').execSync('npx tsx prisma/seed-demo.ts',{stdio:'inherit'})"
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { uploadToS3 } from "../src/lib/storage";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
const FIRM = "demo-firm-001";
const day = 24 * 60 * 60 * 1000;
const rel = (d: number) => new Date(Date.now() + d * day);

const MATTERS = [
  { ref: "HAL-2026-010", title: "Halstead Estates v Meridian Surveyors", client: "Halstead Estates Ltd", org: true, court: "Technology and Construction Court", status: "ACTIVE" },
  { ref: "OKO-2026-011", title: "Okonkwo v Riverside NHS Trust", client: "Chidi Okonkwo", org: false, court: "High Court (KBD)", status: "ACTIVE" },
  { ref: "BRT-2026-012", title: "Bright Futures Academy — employment tribunal", client: "Bright Futures Academy", org: true, court: "Employment Tribunal", status: "ACTIVE" },
  { ref: "VEN-2026-013", title: "Venn Holdings shareholder dispute", client: "Venn Holdings plc", org: true, court: "Business and Property Courts", status: "ON_HOLD" },
  { ref: "PAT-2026-014", title: "Patel v Greenline Logistics", client: "Anita Patel", org: false, court: "County Court at Central London", status: "ACTIVE" },
  { ref: "DAW-2026-015", title: "Dawson family trust administration", client: "Dawson Family Trust", org: true, court: "—", status: "ACTIVE" },
  { ref: "KMA-2026-016", title: "Kumar v Aldgate Developments", client: "Ravi Kumar", org: false, court: "Central London County Court", status: "ACTIVE" },
  { ref: "STL-2026-017", title: "Sterling Bank recovery proceedings", client: "Sterling Bank UK", org: true, court: "High Court (KBD)", status: "ACTIVE" },
  { ref: "MOR-2026-018", title: "Moreno v Cityscape Contractors", client: "Elena Moreno", org: false, court: "Technology and Construction Court", status: "CLOSED" },
  { ref: "THG-2026-019", title: "Thornbury Group data-protection claim", client: "Thornbury Group", org: true, court: "High Court (KBD)", status: "ACTIVE" },
];

const DIRECTIONS = [
  { title: "File and serve witness statements", offset: -3, status: "DRAFT" },
  { title: "Exchange expert reports", offset: 5, status: "PENDING_REVIEW" },
  { title: "Serve disclosure list", offset: 12, status: "DRAFT" },
  { title: "File pre-trial checklist", offset: 21, status: "PENDING_REVIEW" },
];
const KEYDATES = [
  { title: "Defence filing deadline", offset: -2, status: "OVERDUE" },
  { title: "CMC hearing", offset: 9, status: "AT_RISK" },
  { title: "Trial window opens", offset: 40, status: "ON_TRACK" },
];

async function main() {
  const marker = await prisma.matter.findFirst({ where: { firmId: FIRM, reference: MATTERS[0].ref } });
  if (marker) { console.log("seed-demo: already applied — skipping."); return; }

  const owner = await prisma.user.findFirst({ where: { firmId: FIRM, role: "SOLICITOR" } })
    ?? await prisma.user.findFirst({ where: { firmId: FIRM } });
  const bucket = process.env.S3_BUCKET_DOCUMENTS || "documents";
  let matters = 0, contacts = 0, dirs = 0, kds = 0, docs = 0;

  for (const [i, m] of MATTERS.entries()) {
    const contact = await prisma.contact.create({
      data: { firmId: FIRM, type: m.org ? "ORGANISATION" : "PERSON", displayName: m.client, organisationName: m.org ? m.client : null },
    });
    contacts++;
    const matter = await prisma.matter.create({
      data: {
        firmId: FIRM, reference: m.ref, title: m.title, clientName: m.client, clientId: contact.id,
        court: m.court === "—" ? null : m.court, status: m.status as never, ownerId: owner!.id,
        caseNumber: `${2026}-${1000 + i}`,
        createdAt: rel(-(20 + i * 3)),
      },
    });
    matters++;

    if (m.status === "ACTIVE") {
      for (const d of DIRECTIONS.slice(0, (i % 3) + 1)) {
        await prisma.direction.create({ data: { matterId: matter.id, orderNumber: 1, title: d.title, description: d.title, dueDate: rel(d.offset), status: d.status as never } });
        dirs++;
      }
      for (const k of KEYDATES.slice(0, (i % 2) + 1)) {
        await prisma.keyDate.create({ data: { matterId: matter.id, title: k.title, dueDate: rel(k.offset), status: k.status as never, keyDateOwnerId: owner!.id, priority: k.offset < 0 ? "HIGH" : "NORMAL" } });
        kds++;
      }
    }

    // Two documents per matter, with a real (tiny) object so downloads work.
    for (const cat of [["COURT_ORDER", "Directions_Order.pdf"], ["WITNESS_STATEMENT", "Witness_Statement.pdf"]] as const) {
      const key = `${FIRM}/${matter.id}/${cat[1].toLowerCase()}`;
      try { await uploadToS3(bucket, key, Buffer.from(`Demo document for ${m.ref} — ${cat[1]}`), "application/pdf"); } catch { /* object optional */ }
      await prisma.document.create({
        data: { matterId: matter.id, uploadedBy: owner!.id, fileName: cat[1], fileSize: 42_000 + i * 1000, mimeType: "application/pdf", storageKey: key, bucket, category: cat[0] as never, description: `${cat[0].replace("_", " ")} for ${m.title}` },
      });
      docs++;
    }
  }

  console.log(`seed-demo: added ${matters} matters, ${contacts} contacts, ${dirs} directions, ${kds} key dates, ${docs} documents.`);
}

main().then(() => prisma.$disconnect()).catch((e) => { console.error("seed-demo error:", (e as Error).message); process.exit(1); });
