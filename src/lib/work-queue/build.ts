import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "../tenant-context";
import {
  type WorkQueueItem,
  type WorkQueueFilters,
  type WorkQueueViewModel,
  type WorkView,
  type WorkSourceType,
  WORK_VIEWS,
} from "./types";
import { dueLabel, isOverdue, isDueSoon, derivePriority, compareWorkItems } from "./status";

/**
 * Work Queue server-side view model (Milestone 2B).
 *
 * Aggregates supported work items across existing models, always firm-scoped via
 * the trusted TenantContext. Never trusts a client firm/user id, never returns
 * raw Prisma rows, bounds every query, and degrades gracefully if one source
 * fails (partial data) without leaking error detail.
 */
export interface WorkQueueDeps {
  db: PrismaClient;
  ctx: TenantContext;
  now?: () => Date;
}

const SOURCE_FETCH_LIMIT = 200;
export const MAX_WORK_ITEMS = 100;

type MatterRef = { id: string; reference: string; clientName: string } | null;

function matterFields(matter: MatterRef) {
  return matter
    ? {
        matterId: matter.id,
        matterReference: matter.reference,
        clientDisplayName: matter.clientName,
      }
    : {};
}

export async function buildWorkQueue(
  deps: WorkQueueDeps,
  filters: WorkQueueFilters,
): Promise<WorkQueueViewModel> {
  const now = deps.now?.() ?? new Date();
  const firmId = deps.ctx.firmId;
  const userId = deps.ctx.userId;
  const db = deps.db;
  const degradedSources: WorkSourceType[] = [];
  const items: WorkQueueItem[] = [];

  // --- Key dates (open + recently completed) --------------------------------
  try {
    const keyDates = await db.keyDate.findMany({
      where: { matter: { firmId } },
      include: {
        matter: { select: { id: true, reference: true, clientName: true } },
        keyDateOwner: { select: { firstName: true, lastName: true } },
      },
      orderBy: { dueDate: "asc" },
      take: SOURCE_FETCH_LIMIT,
    });
    for (const kd of keyDates) {
      const overdue = !kd.completedAt && isOverdue(kd.dueDate, now);
      const dueSoon = !kd.completedAt && isDueSoon(kd.dueDate, now);
      const breach = kd.status === "BREACH" || kd.status === "OVERDUE";
      const completed = kd.completedAt != null;
      const views: WorkView[] = [];
      if (completed) views.push("completed");
      else {
        if (kd.keyDateOwnerId === userId) views.push("my-work");
        if (overdue) views.push("overdue");
        else if (dueSoon) views.push("due-soon");
        if (breach || overdue) views.push("exceptions");
      }
      if (views.length === 0) continue;
      items.push({
        id: `key-date:${kd.id}`,
        sourceType: "key-date",
        title: kd.title,
        status: completed
          ? "Completed"
          : dueLabel(kd.dueDate, now) ?? "Deadline requires confirmation",
        priority: completed ? "low" : derivePriority({ overdue, dueSoon, breach }),
        dueAt: kd.dueDate ? kd.dueDate.toISOString() : undefined,
        dueLabel: completed ? undefined : dueLabel(kd.dueDate, now),
        assigneeDisplayName: kd.keyDateOwner
          ? `${kd.keyDateOwner.firstName} ${kd.keyDateOwner.lastName}`.trim()
          : undefined,
        requiresAction: !completed,
        actionHref: `/matters/${kd.matterId}?tab=key-dates`,
        views,
        ...matterFields(kd.matter),
      });
    }
  } catch {
    degradedSources.push("key-date");
  }

  // --- Directions (approvals / confirmation / recently confirmed) -----------
  try {
    const directions = await db.direction.findMany({
      where: { matter: { firmId } },
      include: { matter: { select: { id: true, reference: true, clientName: true } } },
      orderBy: { dueDate: "asc" },
      take: SOURCE_FETCH_LIMIT,
    });
    for (const dir of directions) {
      const overdue = isOverdue(dir.dueDate, now);
      const dueSoon = isDueSoon(dir.dueDate, now);
      const views: WorkView[] = [];
      let status = "Awaiting review";
      if (dir.status === "CONFIRMED") {
        views.push("completed");
        status = "Confirmed";
      } else if (dir.status === "PENDING_REVIEW") {
        views.push("approvals");
        if (overdue) views.push("overdue", "exceptions");
        else if (dueSoon) views.push("due-soon");
        status = "Awaiting supervisor approval";
      } else if (dir.status === "DRAFT" || dir.status === "AMENDED") {
        views.push("exceptions");
        if (overdue) views.push("overdue");
        else if (dueSoon) views.push("due-soon");
        status = "Deadline requires confirmation";
      }
      if (views.length === 0) continue;
      const completed = dir.status === "CONFIRMED";
      items.push({
        id: `direction:${dir.id}`,
        sourceType: "direction",
        title: dir.title,
        summary: dir.description?.slice(0, 140),
        status: overdue && !completed ? (dueLabel(dir.dueDate, now) ?? status) : status,
        priority: completed ? "low" : derivePriority({ overdue, dueSoon }),
        dueAt: dir.dueDate ? dir.dueDate.toISOString() : undefined,
        dueLabel: completed ? undefined : dueLabel(dir.dueDate, now),
        requiresAction: !completed,
        actionHref: `/matters/${dir.matterId}/directions`,
        views,
        ...matterFields(dir.matter),
      });
    }
  } catch {
    degradedSources.push("direction");
  }

  // --- Bundles (failed generation) ------------------------------------------
  try {
    const bundles = await db.bundle.findMany({
      where: { matter: { firmId }, status: "FAILED" },
      include: { matter: { select: { id: true, reference: true, clientName: true } } },
      orderBy: { updatedAt: "desc" },
      take: SOURCE_FETCH_LIMIT,
    });
    for (const b of bundles) {
      items.push({
        id: `bundle:${b.id}`,
        sourceType: "bundle",
        title: `Bundle: ${b.title}`,
        status: "Bundle generation failed",
        priority: "critical",
        requiresAction: true,
        actionHref: `/matters/${b.matterId}/bundles`,
        views: ["exceptions"],
        ...matterFields(b.matter),
      });
    }
  } catch {
    degradedSources.push("bundle");
  }

  // --- Notifications (unread, this user only) -------------------------------
  try {
    const notifications = await db.notification.findMany({
      where: { userId, readAt: null },
      orderBy: { createdAt: "desc" },
      take: SOURCE_FETCH_LIMIT,
    });
    for (const n of notifications) {
      items.push({
        id: `notification:${n.id}`,
        sourceType: "notification",
        title: n.title,
        summary: n.message?.slice(0, 140),
        status: "Action required",
        priority: n.type === "ESCALATION" ? "high" : "normal",
        requiresAction: true,
        actionHref: `/notifications`,
        views: ["my-work"],
      });
    }
  } catch {
    degradedSources.push("notification");
  }

  // Counts across all mapped items, per view.
  const counts = Object.fromEntries(
    WORK_VIEWS.map((v) => [v, items.filter((i) => i.views.includes(v)).length]),
  ) as Record<WorkView, number>;

  // Apply the requested view + optional priority/search filters.
  const search = filters.search?.trim().toLowerCase();
  let filtered = items.filter((i) => i.views.includes(filters.view));
  if (filters.priority) filtered = filtered.filter((i) => i.priority === filters.priority);
  if (search) {
    filtered = filtered.filter(
      (i) =>
        i.title.toLowerCase().includes(search) ||
        (i.matterReference?.toLowerCase().includes(search) ?? false),
    );
  }

  filtered.sort(compareWorkItems);

  const limit = Math.min(Math.max(filters.limit, 1), MAX_WORK_ITEMS);
  const total = filtered.length;
  const bounded = filtered.slice(0, limit);

  return {
    view: filters.view,
    items: bounded,
    counts,
    total,
    truncated: total > bounded.length,
    degradedSources,
  };
}
