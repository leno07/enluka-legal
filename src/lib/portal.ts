import { prisma } from "@/lib/prisma";

/**
 * Resolves the Contact a signed-in portal client is linked to. Every portal
 * endpoint scopes its data to this contact id within the client's firm, so a
 * client can only ever see their own matters and documents. Returns null when
 * the account has no linked contact (the caller then returns an empty portal).
 */
export async function getPortalClient(
  userId: string,
  firmId: string,
): Promise<{ contactId: string; displayName: string | null } | null> {
  const account = await prisma.user.findFirst({
    where: { id: userId, firmId },
    select: { contactId: true, portalContact: { select: { displayName: true } } },
  });
  if (!account?.contactId) return null;
  return { contactId: account.contactId, displayName: account.portalContact?.displayName ?? null };
}
