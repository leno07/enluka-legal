/**
 * Contact backfill planning (Milestone 2C1, Part E) — PURE logic, unit-testable.
 *
 * Turns legacy `Matter.clientName` values into a review plan. Rules:
 * - Matters already linked (`clientId` set) are skipped (restartable/idempotent).
 * - One candidate Contact per DISTINCT exact `clientName` string. Different
 *   strings are NEVER merged, even if similar; email is never used to merge.
 * - A name that maps to exactly one unlinked matter is UNAMBIGUOUS → its matter
 *   may be linked. A name spanning multiple matters is AMBIGUOUS (could be the
 *   same or different real-world clients) → proposed for review, NOT auto-linked.
 * - `clientName` is never modified.
 */
export interface LegacyMatter {
  id: string;
  clientName: string;
  clientId: string | null;
}

export interface ContactProposal {
  displayName: string;
  matterIds: string[];
  ambiguous: boolean;
}

export interface BackfillPlan {
  mattersInspected: number;
  alreadyLinked: number;
  skippedEmptyName: number;
  uniqueLegacyNames: number;
  proposals: ContactProposal[];
  linksProposed: number;
  ambiguousGroups: number;
}

export function planMatterContacts(matters: LegacyMatter[]): BackfillPlan {
  let alreadyLinked = 0;
  let skippedEmptyName = 0;
  const groups = new Map<string, string[]>();

  for (const m of matters) {
    if (m.clientId) {
      alreadyLinked++;
      continue;
    }
    const name = m.clientName.trim();
    if (name.length === 0) {
      skippedEmptyName++;
      continue;
    }
    const list = groups.get(name) ?? [];
    list.push(m.id);
    groups.set(name, list);
  }

  const proposals: ContactProposal[] = [];
  let linksProposed = 0;
  let ambiguousGroups = 0;

  for (const [displayName, matterIds] of groups) {
    const ambiguous = matterIds.length > 1;
    if (ambiguous) ambiguousGroups++;
    else linksProposed += 1;
    proposals.push({ displayName, matterIds, ambiguous });
  }

  // Stable ordering for deterministic reports.
  proposals.sort((a, b) => a.displayName.localeCompare(b.displayName));

  return {
    mattersInspected: matters.length,
    alreadyLinked,
    skippedEmptyName,
    uniqueLegacyNames: groups.size,
    proposals,
    linksProposed,
    ambiguousGroups,
  };
}

export interface BackfillArgs {
  dryRun: boolean;
  firmId: string;
  limit: number;
  report?: string;
}

export class BackfillArgError extends Error {}

/** Parse CLI args. Dry-run is the DEFAULT; an explicit firm id is required. */
export function parseBackfillArgs(argv: string[]): BackfillArgs {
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
    throw new BackfillArgError("An explicit --firm-id=<id> is required");
  }
  return { dryRun, firmId, limit, report };
}
