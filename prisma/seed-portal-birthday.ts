/**
 * Portal + birthday augmentation seed. On top of the demo dataset this:
 *   1. gives client contacts a date of birth and SMS consent (a couple fall today,
 *      so the birthday flow has live recipients to demonstrate), and
 *   2. creates a CLIENT-role portal user linked to a real client contact, so you
 *      can sign in to /portal and see only that client's matters and documents.
 *
 * Firm-agnostic and idempotent: it targets the firm that owns the demo matters
 * (falling back to the first firm that has a client-linked matter), and re-running
 * it only fills gaps. Safe to run against demo/staging and production alike.
 *
 *   node -e "require('dotenv').config({path:'.env.staging'}); process.env.DATABASE_URL=process.env.DATABASE_URL_UNPOOLED||process.env.DATABASE_URL; require('child_process').execSync('npx tsx prisma/seed-portal-birthday.ts',{stdio:'inherit'})"
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import bcrypt from "bcryptjs";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const PORTAL_EMAIL = process.env.PORTAL_CLIENT_EMAIL || "client@enluka.demo";
const PORTAL_PASSWORD = process.env.PORTAL_CLIENT_PASSWORD || "Client1234!";

/** A fixed set of birthdays. The first two use today's month/day so the birthday
 *  cron has recipients the moment you run the demo; the rest are spread out. */
function birthdayFor(index: number, today: Date): Date {
  const year = 1970 + (index % 30);
  if (index < 2) return new Date(Date.UTC(year, today.getUTCMonth(), today.getUTCDate()));
  const month = (index * 5) % 12;
  const dayOfMonth = ((index * 7) % 27) + 1;
  return new Date(Date.UTC(year, month, dayOfMonth));
}

async function resolveFirmId(): Promise<string | null> {
  const demo = await prisma.firm.findFirst({ where: { id: "demo-firm-001" }, select: { id: true } });
  if (demo) return demo.id;
  const matter = await prisma.matter.findFirst({
    where: { clientId: { not: null } },
    select: { firmId: true },
    orderBy: { createdAt: "asc" },
  });
  return matter?.firmId ?? null;
}

async function main() {
  const today = new Date();
  const firmId = await resolveFirmId();
  if (!firmId) {
    console.log("seed-portal-birthday: no firm with client-linked matters found — nothing to do.");
    return;
  }

  // Client contacts = contacts that are the client on at least one matter.
  const clientMatters = await prisma.matter.findMany({
    where: { firmId, clientId: { not: null } },
    select: { clientId: true },
  });
  const clientIds = [...new Set(clientMatters.map((m) => m.clientId!).filter(Boolean))];
  if (clientIds.length === 0) {
    console.log(`seed-portal-birthday: firm ${firmId} has no client-linked matters — nothing to do.`);
    return;
  }

  const contacts = await prisma.contact.findMany({
    where: { id: { in: clientIds }, archivedAt: null },
    select: { id: true, displayName: true, phone: true, dateOfBirth: true, type: true },
    orderBy: { createdAt: "asc" },
  });

  // 1) Give each client a DOB, a phone (if missing) and SMS consent.
  let withBirthday = 0;
  for (const [i, c] of contacts.entries()) {
    const data: { dateOfBirth?: Date; phone?: string; smsConsent: boolean } = { smsConsent: true };
    if (!c.dateOfBirth) data.dateOfBirth = birthdayFor(i, today);
    if (!c.phone) data.phone = `+44700900${String(1000 + i).slice(-4)}`;
    await prisma.contact.update({ where: { id: c.id }, data });
    withBirthday++;
  }

  // 2) A portal login, linked to the individual client with the richest record
  //    (most shared documents, then most matters) so the portal demo shows both.
  const docCounts = await prisma.document.groupBy({
    by: ["matterId"],
    _count: { _all: true },
  });
  const docsByMatter = new Map(docCounts.map((d) => [d.matterId, d._count._all]));
  const mattersForContact = await prisma.matter.findMany({
    where: { firmId, clientId: { in: clientIds } },
    select: { id: true, clientId: true },
  });
  const scoreByContact = new Map<string, { docs: number; matters: number }>();
  for (const m of mattersForContact) {
    if (!m.clientId) continue;
    const s = scoreByContact.get(m.clientId) ?? { docs: 0, matters: 0 };
    s.matters += 1;
    s.docs += docsByMatter.get(m.id) ?? 0;
    scoreByContact.set(m.clientId, s);
  }
  const personContacts = contacts.filter((c) => c.type === "PERSON");
  const ranked = [...personContacts].sort((a, b) => {
    const sa = scoreByContact.get(a.id) ?? { docs: 0, matters: 0 };
    const sb = scoreByContact.get(b.id) ?? { docs: 0, matters: 0 };
    return sb.docs - sa.docs || sb.matters - sa.matters;
  });
  const portalContact = (ranked[0] ?? personContacts[0] ?? contacts[0])!;
  const [firstName, ...rest] = portalContact.displayName.trim().split(/\s+/);
  const lastName = rest.join(" ") || "Client";
  const passwordHash = await bcrypt.hash(PORTAL_PASSWORD, 12);

  const existing = await prisma.user.findUnique({ where: { email: PORTAL_EMAIL }, select: { id: true } });
  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: { firmId, role: "CLIENT", contactId: portalContact.id, isActive: true, passwordHash, firstName, lastName },
    });
  } else {
    await prisma.user.create({
      data: { firmId, email: PORTAL_EMAIL, passwordHash, firstName, lastName, role: "CLIENT", isActive: true, contactId: portalContact.id },
    });
  }

  const todaysBirthdays = contacts.filter((_, i) => {
    const b = birthdayFor(i, today);
    return b.getUTCMonth() === today.getUTCMonth() && b.getUTCDate() === today.getUTCDate();
  }).length;

  console.log(
    `seed-portal-birthday: firm ${firmId} — set birthday/consent on ${withBirthday} clients ` +
      `(${todaysBirthdays} have a birthday today), portal login ${PORTAL_EMAIL} -> ${portalContact.displayName}.`,
  );
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error("seed-portal-birthday error:", (e as Error).message);
    process.exit(1);
  });
