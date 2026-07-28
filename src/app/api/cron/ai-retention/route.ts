import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { purgeExpiredArtifacts } from "@/lib/ai/retention-service";

/**
 * GET /api/cron/ai-retention — scheduled purge of AI artifacts whose per-task
 * retention has elapsed (see vercel.json). Protected by CRON_SECRET: Vercel Cron
 * sends `Authorization: Bearer <CRON_SECRET>` when that env var is set. Refuses to
 * run unprotected in production. Deletes content-bearing records only; run/usage
 * telemetry is retained.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    if (req.headers.get("authorization") !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 503 });
  }

  try {
    const summary = await purgeExpiredArtifacts(prisma, new Date());
    return NextResponse.json({ ok: true, ...summary });
  } catch {
    return NextResponse.json({ error: "Retention purge failed" }, { status: 500 });
  }
}
