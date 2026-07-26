/**
 * Backfill legacy Matter.clientName into first-class Contacts (Milestone 2C1).
 *
 * DRY-RUN BY DEFAULT. Requires an explicit --firm-id. Never merges on name/email,
 * never modifies clientName, links only unambiguous single-matter names, and is
 * restartable (already-linked matters are skipped). Do NOT run against production.
 *
 *   npm run backfill:matter-contacts -- --dry-run --firm-id=<id> [--limit=N] [--report=path]
 *   npm run backfill:matter-contacts -- --apply   --firm-id=<id>   (writes; dev only)
 */
import "dotenv/config";
import { writeFileSync } from "node:fs";
import { prisma } from "../src/lib/prisma";
import {
  parseBackfillArgs,
  planMatterContacts,
  BackfillArgError,
  type LegacyMatter,
} from "../src/lib/contacts/backfill";
import { assertStagingSafe, StagingGuardError } from "../src/lib/staging/environment";

async function main() {
  let args;
  try {
    args = parseBackfillArgs(process.argv.slice(2));
  } catch (err) {
    if (err instanceof BackfillArgError) {
      console.error(`backfill: ${err.message}`);
      process.exit(2);
    }
    throw err;
  }

  const matters = (await prisma.matter.findMany({
    where: { firmId: args.firmId },
    select: { id: true, clientName: true, clientId: true },
    orderBy: { createdAt: "asc" },
    take: args.limit,
  })) as LegacyMatter[];

  const plan = planMatterContacts(matters);

  // Console output = COUNTS ONLY (no client names). The optional report file
  // contains proposal names for review and should be handled as sensitive.
  console.log(
    JSON.stringify(
      {
        firmId: args.firmId,
        dryRun: args.dryRun,
        mattersInspected: plan.mattersInspected,
        alreadyLinked: plan.alreadyLinked,
        skippedEmptyName: plan.skippedEmptyName,
        uniqueLegacyNames: plan.uniqueLegacyNames,
        contactsProposed: plan.proposals.length,
        linksProposed: plan.linksProposed,
        ambiguousGroups: plan.ambiguousGroups,
      },
      null,
      2,
    ),
  );

  if (args.report) {
    writeFileSync(args.report, JSON.stringify(plan, null, 2), "utf8");
    console.log(`backfill: report written to ${args.report}`);
  }

  if (args.dryRun) {
    console.log("backfill: dry-run only — no changes written.");
    return;
  }

  // Writing requires an explicitly-confirmed staging environment (fails closed).
  try {
    assertStagingSafe();
  } catch (err) {
    if (err instanceof StagingGuardError) {
      console.error(`backfill: ${err.message}`);
      process.exit(3);
    }
    throw err;
  }

  // Apply: create + link only UNAMBIGUOUS single-matter names, in bounded
  // transactions. Ambiguous groups are never auto-written (review required).
  let created = 0;
  let linked = 0;
  for (const proposal of plan.proposals) {
    if (proposal.ambiguous) continue;
    const matterId = proposal.matterIds[0];
    try {
      await prisma.$transaction(async (tx) => {
        const contact = await tx.contact.create({
          data: {
            firmId: args.firmId,
            type: "PERSON",
            displayName: proposal.displayName,
          },
          select: { id: true },
        });
        const res = await tx.matter.updateMany({
          where: { id: matterId, firmId: args.firmId, clientId: null },
          data: { clientId: contact.id },
        });
        if (res.count === 1) {
          created++;
          linked++;
        }
      });
    } catch {
      console.error(`backfill: failed to link matter ${matterId}`);
    }
  }
  console.log(`backfill: created ${created} contacts, linked ${linked} matters.`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("backfill: fatal error");
    console.error(err instanceof Error ? err.message : "unknown");
    process.exit(1);
  });
