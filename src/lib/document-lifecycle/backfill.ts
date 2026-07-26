/**
 * Document version backfill planning (Milestone 2C2B, Part E) — PURE logic,
 * unit-testable, no DB or storage access.
 *
 * Registers each existing `Document`'s CURRENT storage object as version 1,
 * WITHOUT moving, copying or renaming the object (the version row simply
 * references the existing `storageKey`/`bucket`). Rules:
 * - A document that already has ANY version row is skipped (restartable/idempotent).
 * - A document missing its storage key is reported, never backfilled.
 * - `Document.hash` (if present) becomes the version-1 checksum; otherwise null.
 * - No client names or file names are emitted to the console (counts only); the
 *   optional report file is sensitive and holds ids only.
 */
export interface DocumentForBackfill {
  id: string;
  firmId: string;
  matterId: string;
  storageKey: string | null;
  bucket: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  hash: string | null;
  existingVersionCount: number;
}

export interface VersionBackfillAction {
  documentId: string;
  firmId: string;
  storageKey: string;
  bucket: string;
  originalFileName: string;
  mimeType: string;
  sizeBytes: number;
  checksum: string | null;
}

export interface VersionBackfillPlan {
  inspected: number;
  alreadyBackfilled: number;
  missingStorage: string[];
  toCreate: VersionBackfillAction[];
}

export function planVersionBackfill(
  docs: DocumentForBackfill[],
): VersionBackfillPlan {
  let alreadyBackfilled = 0;
  const missingStorage: string[] = [];
  const toCreate: VersionBackfillAction[] = [];

  for (const d of docs) {
    if (d.existingVersionCount > 0) {
      alreadyBackfilled++;
      continue;
    }
    if (!d.storageKey || d.storageKey.trim().length === 0) {
      missingStorage.push(d.id);
      continue;
    }
    toCreate.push({
      documentId: d.id,
      firmId: d.firmId,
      storageKey: d.storageKey,
      bucket: d.bucket,
      originalFileName: d.fileName,
      mimeType: d.mimeType,
      sizeBytes: d.fileSize,
      checksum: d.hash ?? null,
    });
  }

  // Stable ordering for deterministic reports.
  toCreate.sort((a, b) => a.documentId.localeCompare(b.documentId));
  missingStorage.sort();

  return {
    inspected: docs.length,
    alreadyBackfilled,
    missingStorage,
    toCreate,
  };
}

export interface VersionBackfillArgs {
  dryRun: boolean;
  firmId: string;
  limit: number;
  report?: string;
}

export class VersionBackfillArgError extends Error {}

/** Parse CLI args. Dry-run is the DEFAULT; an explicit firm id is REQUIRED. */
export function parseVersionBackfillArgs(argv: string[]): VersionBackfillArgs {
  let dryRun = true;
  let firmId = "";
  let limit = 500;
  let report: string | undefined;

  for (const arg of argv) {
    if (arg === "--dry-run") dryRun = true;
    else if (arg === "--apply" || arg === "--no-dry-run") dryRun = false;
    else if (arg.startsWith("--firm-id=")) firmId = arg.slice("--firm-id=".length).trim();
    else if (arg.startsWith("--limit=")) {
      const n = Number(arg.slice("--limit=".length));
      if (Number.isFinite(n) && n > 0) limit = Math.min(Math.floor(n), 5000);
    } else if (arg.startsWith("--report=")) report = arg.slice("--report=".length).trim();
  }

  if (!firmId) {
    throw new VersionBackfillArgError("An explicit --firm-id=<id> is required");
  }
  return { dryRun, firmId, limit, report };
}
