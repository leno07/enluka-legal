import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auditLog } from "@/lib/audit";
import { runBirthdayMessages } from "@/lib/sms/birthday";
import { getConfiguredSmsProvider } from "@/lib/sms/provider";

/**
 * GET /api/cron/birthday-messages — daily trigger that sends birthday greetings to
 * consented clients whose birthday is today. Scheduled by Vercel Cron (see
 * vercel.json). Protected by CRON_SECRET: Vercel Cron sends
 * `Authorization: Bearer <CRON_SECRET>` when that env var is set.
 *
 * With no SMS provider configured the greetings are safely skipped and recorded,
 * so the flow is fully testable now; wire a provider (e.g. Termii or Twilio) later.
 */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    if (req.headers.get("authorization") !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production") {
    // Refuse to run unprotected in production.
    return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 503 });
  }

  try {
    const provider = getConfiguredSmsProvider();
    const summary = await runBirthdayMessages(
      { db: prisma },
      provider,
      new Date(),
      async (e) => {
        await auditLog({
          firmId: e.firmId,
          action: "CREATE",
          entityType: "BirthdaySms",
          entityId: e.contactId,
          // Never logs the phone number or message body.
          newValue: { status: e.status, providerRef: e.providerRef, provider: provider.name },
        });
      },
    );
    return NextResponse.json({ ok: true, provider: provider.name, ...summary });
  } catch {
    return NextResponse.json({ error: "Birthday run failed" }, { status: 500 });
  }
}
