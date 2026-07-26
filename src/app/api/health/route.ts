import { NextResponse } from "next/server";
import { resolveEnvironment } from "@/lib/staging/environment";

/**
 * GET /api/health — liveness probe (Milestone 2D). Cheap, dependency-free, and
 * safe to expose: it reports the resolved environment and configured-capability
 * booleans WITHOUT touching the database, Redis or storage, and WITHOUT revealing
 * any secret, host, token or connection string. Readiness (DB/Redis/storage
 * round-trips) is a separate operational probe run inside the trust boundary.
 */
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(
    {
      status: "ok",
      environment: resolveEnvironment(),
      // Presence booleans only — never the values.
      config: {
        database: !!process.env.DATABASE_URL,
        redis: !!process.env.REDIS_URL,
        storage: !!process.env.S3_ENDPOINT,
        malwareScanning: !!process.env.MALWARE_SCANNING_ENABLED,
      },
      time: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
