import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "../tenant-context";
import { canSeeFinance } from "../ui-visibility";
import { dueLabel, isOverdue, isDueSoon } from "../work-queue/status";
import type {
  MatterCommandCentreViewModel,
  MatterActionVM,
  ChronologyEntryVM,
} from "./types";

/**
 * Matter Command Centre server-side view model (Milestone 2B).
 *
 * Always firm-scoped via the trusted TenantContext. A cross-firm or missing
 * matter id returns `null` so the caller can produce the existing safe 404 —
 * never revealing whether the matter exists in another firm. Every related query
 * is bounded and firm-verified through the parent matter. No raw sensitive/audit
 * fields are returned; financial figures are gated by permission.
 */
export interface MatterCcDeps {
  db: PrismaClient;
  ctx: TenantContext;
  now?: () => Date;
}

const LIST_LIMIT = 25;
const DOC_LIMIT = 10;
const CHRONOLOGY_LIMIT = 15;

export async function buildMatterCommandCentre(
  deps: MatterCcDeps,
  matterId: string,
): Promise<MatterCommandCentreViewModel | null> {
  const now = deps.now?.() ?? new Date();
  const { db, ctx } = deps;

  const matter = await db.matter.findFirst({
    where: { id: matterId, firmId: ctx.firmId },
    include: {
      owner: { select: { firstName: true, lastName: true } },
      client: { select: { id: true, displayName: true } },
    },
  });
  if (!matter) return null;

  const [directions, keyDates, documents, bundles] = await Promise.all([
    db.direction.findMany({
      where: { matterId },
      orderBy: { dueDate: "asc" },
      take: LIST_LIMIT,
    }),
    db.keyDate.findMany({
      where: { matterId },
      orderBy: { dueDate: "asc" },
      take: LIST_LIMIT,
    }),
    db.document.findMany({
      where: { matterId },
      orderBy: { createdAt: "desc" },
      take: DOC_LIMIT,
      include: {
        versions: { where: { status: "ACTIVE" }, select: { versionNumber: true }, take: 1 },
        retention: { select: { legalHold: true } },
      },
    }),
    db.bundle.findMany({
      where: { matterId },
      orderBy: { updatedAt: "desc" },
      take: DOC_LIMIT,
    }),
  ]);

  // Firm-scoped document lifecycle signals for this matter (Milestone 2C2B).
  const [legalHoldCount, activeShareCount, retentionReviewCount] = await Promise.all([
    db.documentRetention.count({
      where: { firmId: ctx.firmId, legalHold: true, document: { matterId } },
    }),
    db.documentShare.count({
      where: { firmId: ctx.firmId, status: "ACTIVE", expiresAt: { gt: now }, document: { matterId } },
    }),
    db.documentRetention.count({
      where: { firmId: ctx.firmId, disposition: "REVIEW", reviewAt: { lte: now }, document: { matterId } },
    }),
  ]);

  const canViewFinancials = canSeeFinance(ctx.role);
  const archived = matter.status === "ARCHIVED";

  // --- Derived facts --------------------------------------------------------
  const openDirections = directions.filter((d) => d.status !== "CONFIRMED" && d.status !== "VACATED");
  const openKeyDates = keyDates.filter((k) => k.completedAt == null);
  const failedBundles = bundles.filter((b) => b.status === "FAILED");
  const pendingApprovals = directions.filter((d) => d.status === "PENDING_REVIEW");
  const overdueKeyDates = openKeyDates.filter((k) => isOverdue(k.dueDate, now) || k.status === "OVERDUE" || k.status === "BREACH");
  const unconfirmedDirections = openDirections.filter((d) => d.status === "DRAFT" || d.status === "AMENDED");

  // --- Next actions ---------------------------------------------------------
  const nextActions: MatterActionVM[] = [];
  for (const k of overdueKeyDates.slice(0, 3)) {
    nextActions.push({
      id: `kd-${k.id}`,
      label: `Key date overdue: ${k.title}`,
      detail: dueLabel(k.dueDate, now),
      tone: "danger",
      href: `/matters/${matterId}?tab=key-dates`,
    });
  }
  for (const d of unconfirmedDirections.slice(0, 3)) {
    nextActions.push({
      id: `dir-${d.id}`,
      label: `Confirm direction: ${d.title}`,
      detail: "Deadline requires confirmation",
      tone: "warning",
      href: `/matters/${matterId}/directions`,
    });
  }
  for (const b of failedBundles.slice(0, 2)) {
    nextActions.push({
      id: `bn-${b.id}`,
      label: `Bundle generation failed: ${b.title}`,
      tone: "danger",
      href: `/matters/${matterId}/bundles`,
    });
  }
  if (!matter.ownerId) {
    nextActions.push({
      id: "no-owner",
      label: "Matter has no responsible owner",
      tone: "warning",
      href: `/matters/${matterId}`,
    });
  }

  // --- Risks ----------------------------------------------------------------
  const risks: MatterActionVM[] = [];
  if (overdueKeyDates.length) risks.push({ id: "r-overdue-kd", label: `${overdueKeyDates.length} key date(s) overdue`, tone: "danger", href: `/matters/${matterId}?tab=key-dates` });
  if (unconfirmedDirections.length) risks.push({ id: "r-unconfirmed", label: `${unconfirmedDirections.length} direction(s) awaiting confirmation`, tone: "warning", href: `/matters/${matterId}/directions` });
  if (failedBundles.length) risks.push({ id: "r-bundle", label: `${failedBundles.length} bundle(s) failed to generate`, tone: "danger", href: `/matters/${matterId}/bundles` });
  if (archived) risks.push({ id: "r-archived", label: "Matter is archived", tone: "neutral", href: `/matters/${matterId}` });

  const riskFlags = risks.map((r) => r.label);

  // --- Chronology (from domain records, not raw audit) ----------------------
  const chronology: ChronologyEntryVM[] = [];
  for (const d of directions) chronology.push({ id: `c-dir-${d.id}`, when: d.createdAt.toISOString(), label: `Direction added: ${d.title}`, sourceType: "direction", href: `/matters/${matterId}/directions` });
  for (const k of keyDates) chronology.push({ id: `c-kd-${k.id}`, when: k.createdAt.toISOString(), label: `Key date added: ${k.title}`, sourceType: "key-date", href: `/matters/${matterId}?tab=key-dates` });
  for (const doc of documents) chronology.push({ id: `c-doc-${doc.id}`, when: doc.createdAt.toISOString(), label: `Document uploaded: ${doc.fileName}`, sourceType: "document", href: `/matters/${matterId}/documents` });
  for (const b of bundles) chronology.push({ id: `c-bn-${b.id}`, when: (b.generatedAt ?? b.updatedAt).toISOString(), label: `Bundle ${b.status.toLowerCase()}: ${b.title}`, sourceType: "bundle", href: `/matters/${matterId}/bundles` });
  chronology.sort((a, b) => Date.parse(b.when) - Date.parse(a.when));
  const boundedChronology = chronology.slice(0, CHRONOLOGY_LIMIT);
  const lastActivityAt = boundedChronology[0]?.when;

  // --- Matter Pulse (real data; no AI; financials gated) --------------------
  const upcoming = [
    ...openKeyDates.map((k) => k.dueDate),
    ...openDirections.map((d) => d.dueDate),
  ].filter((d): d is Date => d != null && !isOverdue(d, now));
  upcoming.sort((a, b) => a.getTime() - b.getTime());
  const nextDeadline = upcoming[0];
  const anyDueSoon =
    openKeyDates.some((k) => isDueSoon(k.dueDate, now)) ||
    openDirections.some((d) => isDueSoon(d.dueDate, now));
  const urgency: "low" | "medium" | "high" =
    overdueKeyDates.length || failedBundles.length ? "high" : anyDueSoon ? "medium" : "low";

  return {
    header: {
      id: matter.id,
      reference: matter.reference,
      title: matter.title,
      // Prefer the linked Contact's name; fall back to the legacy free-text
      // clientName. The legacy value is never rewritten.
      clientDisplayName: matter.client?.displayName ?? matter.clientName,
      clientId: matter.client?.id ?? undefined,
      clientLinked: matter.client != null,
      status: matter.status,
      court: matter.court ?? undefined,
      caseNumber: matter.caseNumber ?? undefined,
      judge: matter.judge ?? undefined,
      responsibleOwner: matter.owner
        ? `${matter.owner.firstName} ${matter.owner.lastName}`.trim()
        : undefined,
      openedAt: matter.createdAt.toISOString(),
      lastActivityAt,
      archived,
      restricted: false,
    },
    pulse: {
      urgency,
      nextDeadline: nextDeadline
        ? nextDeadline.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
        : undefined,
      openTasks: openDirections.length + openKeyDates.length,
      clientSentiment: "neutral", // no supported field; never AI-derived
      wipPounds: 0,
      // Financial figures are not available in this milestone, so the Pulse
      // shows a restricted/unavailable state rather than a fabricated total.
      canViewFinancials: false,
      unresolvedApprovals: pendingApprovals.length,
      riskFlags,
    },
    nextActions,
    risks,
    chronology: boundedChronology,
    directions: directions.map((d) => ({
      id: d.id,
      title: d.title,
      status: d.status,
      dueLabel: d.status === "CONFIRMED" ? undefined : dueLabel(d.dueDate, now),
    })),
    keyDates: keyDates.map((k) => ({
      id: k.id,
      title: k.title,
      dueLabel: dueLabel(k.dueDate, now) ?? "No date",
      status: k.status,
      confirmed: k.completedAt != null,
    })),
    documents: documents.map((d) => ({
      id: d.id,
      fileName: d.fileName,
      category: d.category,
      currentVersion: d.versions[0]?.versionNumber,
      onLegalHold: d.retention?.legalHold ?? false,
    })),
    documentLifecycle: { legalHoldCount, activeShareCount, retentionReviewCount },
    bundles: bundles.map((b) => ({
      id: b.id,
      title: b.title,
      status: b.status,
      failed: b.status === "FAILED",
    })),
    canViewFinancials,
    financialsAvailable: false,
  };
}
