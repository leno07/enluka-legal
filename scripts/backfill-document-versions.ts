/**
 * Backfill existing Documents as version 1 (Milestone 2C2B, Part E).
 *
 * DRY-RUN BY DEFAULT. Requires an explicit --firm-id. Registers each existing
 * document's CURRENT storage object as version 1 WITHOUT moving/copying the object
 * (the version row references the existing storage_key). Restartable and
 * idempotent: documents that already have a version row are skipped. Console
 * output is COUNTS ONLY (no client or file names). Do NOT run against production.
 *
 *   npm run backfill:document-versions -- --dry-run --firm-id=<id> [--limit=N] [--report=path]
 *   npm run backfill:document-versions -- --apply   --firm-id=<id>   (writes; dev only)
 */
import "dotenv/config";
import { writeFileSync } from "node:fs";
import { prisma } from "../src/lib/prisma";
import {
  parseVersionBackfillArgs,
  planVersionBackfill,
  VersionBackfillArgError,
  type DocumentForBackfill,
} from "../src/lib/document-lifecycle/backfill";
import { assertStagingSafe, StagingGuardError } from "../src/lib/staging/environment";

async function main() {
  let args;
  try {
    args = parseVersionBackfillArgs(process.argv.slice(2));
  } catch (err) {
    if (err instanceof VersionBackfillArgError) {
      console.error(`backfill: ${err.message}`);
      process.exit(2);
    }
    throw err;
  }

  // Firm-scoped through the parent matter; bounded batch.
  const rows = await prisma.document.findMany({
    where: { matter: { firmId: args.firmId } },
    select: {
      id: true,
      matterId: true,
      storageKey: true,
      bucket: true,
      fileName: true,
      mimeType: true,
      fileSize: true,
      hash: true,
      _count: { select: { versions: true } },
    },
    orderBy: { createdAt: "asc" },
    take: args.limit,
  });

  const docs: DocumentForBackfill[] = rows.map((r) => ({
    id: r.id,
    firmId: args.firmId,
    matterId: r.matterId,
    storageKey: r.storageKey,
    bucket: r.bucket,
    fileName: r.fileName,
    mimeType: r.mimeType,
    fileSize: r.fileSize,
    hash: r.hash,
    existingVersionCount: r._count.versions,
  }));

  const plan = planVersionBackfill(docs);

  // Counts only — never names.
  console.log(
    JSON.stringify(
      {
        firmId: args.firmId,
        dryRun: args.dryRun,
        inspected: plan.inspected,
        alreadyBackfilled: plan.alreadyBackfilled,
        missingStorage: plan.missingStorage.length,
        toCreate: plan.toCreate.length,
      },
      null,
      2,
    ),
  );

  if (args.report) {
    // Report holds ids only (still treat as sensitive).
    writeFileSync(
      args.report,
      JSON.stringify(
        {
          firmId: args.firmId,
          missingStorage: plan.missingStorage,
          toCreate: plan.toCreate.map((a) => ({ documentId: a.documentId })),
        },
        null,
        2,
      ),
      "utf8",
    );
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

  // Apply: create version 1 for each planned document. Re-check the version count
  // inside the transaction so a concurrent run cannot create a duplicate v1.
  let created = 0;
  for (const action of plan.toCreate) {
    try {
      await prisma.$transaction(async (tx) => {
        const existing = await tx.documentVersion.count({
          where: { documentId: action.documentId },
        });
        if (existing > 0) return; // another run got there first — idempotent
        await tx.documentVersion.create({
          data: {
            firmId: action.firmId,
            documentId: action.documentId,
            versionNumber: 1,
            storageKey: action.storageKey,
            bucket: action.bucket,
            originalFileName: action.originalFileName,
            mimeType: action.mimeType,
            sizeBytes: action.sizeBytes,
            checksum: action.checksum,
            status: "ACTIVE",
            note: "Backfilled from existing document (v1)",
          },
        });
        created++;
      });
    } catch {
      console.error(`backfill: failed to backfill document ${action.documentId}`);
    }
  }
  console.log(`backfill: created ${created} version-1 records.`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("backfill: fatal error");
    console.error(err instanceof Error ? err.message : "unknown");
    process.exit(1);
  });
