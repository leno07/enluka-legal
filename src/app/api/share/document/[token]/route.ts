import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auditLog } from "@/lib/audit";
import { generateDownloadUrl } from "@/lib/storage";
import { isDocumentSecureSharingEnabled } from "@/lib/feature-flags";
import { safeContentDisposition } from "@/lib/document-workspace/security";
import { resolvePublicShare } from "@/lib/document-lifecycle/sharing";
import { hashShareToken } from "@/lib/document-lifecycle/keys";
import {
  checkRateLimit,
  deriveShareRateKey,
  clientSignalFromHeaders,
  getDefaultRateLimitStore,
  SHARE_RATE_LIMIT,
} from "@/lib/security/rate-limit";

/**
 * GET /api/share/document/[token] — PUBLIC bearer-link resolution.
 *
 * No authentication. Reveals nothing about invalid tokens (a single generic
 * "unavailable" for every rejection). On success, returns a short-lived signed
 * download URL and the minimum public metadata. The storage key is resolved
 * server-side and never returned. Search engines are told not to index. Only a
 * non-sensitive share identifier is logged — never the token or a signed URL.
 */
const GENERIC = { error: "This link is unavailable", code: "SHARE_UNAVAILABLE" };
const NOINDEX = { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" };

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  if (!isDocumentSecureSharingEnabled()) {
    return NextResponse.json(GENERIC, { status: 404, headers: NOINDEX });
  }
  const { token } = await params;
  try {
    // Rate-limit by a HASH PREFIX of the token (never the raw token) + a hashed
    // client signal. Protects against repeated invalid-token probing; fails open
    // on a limiter outage so legitimate downloads keep working (documented policy).
    const rlKey = deriveShareRateKey(hashShareToken(token), clientSignalFromHeaders(req.headers));
    const rl = await checkRateLimit(getDefaultRateLimitStore(), rlKey, SHARE_RATE_LIMIT);
    if (!rl.allowed) {
      return NextResponse.json(GENERIC, { status: 429, headers: NOINDEX });
    }

    const result = await resolvePublicShare(prisma, token);
    if (!result.ok) {
      return NextResponse.json(GENERIC, { status: 404, headers: NOINDEX });
    }

    // Public downloads are always forced attachments (never inline active content).
    const disposition = safeContentDisposition(result.fileName, "attachment");
    const url = await generateDownloadUrl(result.bucket, result.storageKey, 300, {
      contentDisposition: disposition,
      contentType: "application/octet-stream",
    });

    // Audit records the firm + share id (not the token) with a null user (public actor).
    await auditLog({
      firmId: result.firmId,
      action: "DOWNLOAD",
      entityType: "DocumentShare",
      entityId: result.shareId,
      newValue: { event: "public_share_download" },
    });

    return NextResponse.json({ document: result.public, downloadUrl: url }, { headers: NOINDEX });
  } catch {
    return NextResponse.json(GENERIC, { status: 404, headers: NOINDEX });
  }
}
