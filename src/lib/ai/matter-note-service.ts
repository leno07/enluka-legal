import type { PrismaClient } from "@prisma/client";
import type { TenantContext } from "@/lib/tenant-context";

/**
 * Ordinary application service for matter notes. This is the human-triggered
 * service that actually writes to the domain — the AI model never calls it. It is
 * firm-scoped: a note can only be created against a matter in the caller's firm.
 */
export type CreateMatterNoteInput = Readonly<{
  matterId: string;
  body: string;
  source: "MANUAL" | "AI_DERIVED";
  aiArtifactId?: string;
}>;

export async function createMatterNote(
  db: PrismaClient,
  tenant: TenantContext,
  input: CreateMatterNoteInput,
): Promise<{ id: string } | null> {
  const matter = await db.matter.findFirst({
    where: { id: input.matterId, firmId: tenant.firmId },
    select: { id: true },
  });
  if (!matter) return null;

  const note = await db.matterNote.create({
    data: {
      firmId: tenant.firmId,
      matterId: input.matterId,
      body: input.body.slice(0, 20_000),
      source: input.source,
      aiArtifactId: input.aiArtifactId ?? null,
      createdById: tenant.userId,
    },
    select: { id: true },
  });
  return { id: note.id };
}

export async function listMatterNotes(db: PrismaClient, tenant: TenantContext, matterId: string) {
  return db.matterNote.findMany({
    where: { firmId: tenant.firmId, matterId },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, body: true, source: true, aiArtifactId: true, createdById: true, createdAt: true },
  });
}
