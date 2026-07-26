import type { PrismaClient } from "@prisma/client";
import type { SmsProvider } from "./provider";

/**
 * Automated birthday greetings by SMS (consent-gated, idempotent).
 *
 * Recipients are contacts whose date of birth falls today, who have a phone number
 * AND have given SMS consent (`smsConsent`). Consent is required under UK PECR for
 * this kind of message. Each greeting is sent at most once per contact per day,
 * enforced with the `processed_events` table. Sending goes through an injectable
 * provider; with no provider configured, sends are safely skipped and recorded.
 */
export interface BirthdayDeps {
  db: PrismaClient;
}

export interface BirthdayRecipient {
  id: string;
  firmId: string;
  displayName: string;
  phone: string;
  firmName: string;
}

/** The greeting body. Kept short (one SMS segment where possible); no PII beyond the name. */
export function birthdayMessage(displayName: string, firmName: string): string {
  const first = displayName.trim().split(/\s+/)[0] || displayName.trim() || "there";
  return `Happy birthday, ${first}! Warm wishes from all of us at ${firmName}.`;
}

function isSameMonthDay(dob: Date, today: Date): boolean {
  return dob.getUTCMonth() === today.getUTCMonth() && dob.getUTCDate() === today.getUTCDate();
}

const dateKey = (d: Date) => d.toISOString().slice(0, 10);

/** Contacts with a birthday today, a phone and SMS consent, across all firms. */
export async function findBirthdayRecipients(
  deps: BirthdayDeps,
  today: Date,
): Promise<BirthdayRecipient[]> {
  const rows = await deps.db.contact.findMany({
    where: {
      archivedAt: null,
      smsConsent: true,
      NOT: { phone: null },
      dateOfBirth: { not: null },
    },
    select: {
      id: true,
      firmId: true,
      displayName: true,
      phone: true,
      dateOfBirth: true,
      firm: { select: { name: true } },
    },
  });
  return rows
    .filter((r) => r.dateOfBirth && isSameMonthDay(r.dateOfBirth, today) && r.phone)
    .map((r) => ({
      id: r.id,
      firmId: r.firmId,
      displayName: r.displayName,
      phone: r.phone!,
      firmName: r.firm.name,
    }));
}

export interface BirthdayRunSummary {
  considered: number;
  sent: number;
  skipped: number;
  errors: number;
}

/**
 * Send today's birthday greetings. Idempotent per (contact, day): a marker is
 * reserved first so a second run the same day never re-sends. A transient provider
 * error releases the marker so the next run can retry. Never logs the phone or body.
 */
export async function runBirthdayMessages(
  deps: BirthdayDeps,
  provider: SmsProvider,
  today: Date,
  audit?: (e: { firmId: string; contactId: string; status: string; providerRef?: string }) => Promise<void>,
): Promise<BirthdayRunSummary> {
  const recipients = await findBirthdayRecipients(deps, today);
  const consumer = "birthday-sms";
  const day = dateKey(today);
  const summary: BirthdayRunSummary = { considered: recipients.length, sent: 0, skipped: 0, errors: 0 };

  for (const r of recipients) {
    const eventId = `${r.id}:${day}`;
    // Reserve first (prevents duplicates across concurrent or repeated runs).
    try {
      await deps.db.processedEvent.create({ data: { consumer, eventId } });
    } catch (err) {
      if ((err as { code?: string }).code === "P2002") {
        summary.skipped++;
        continue;
      }
      throw err;
    }

    const result = await provider.send({ to: r.phone, body: birthdayMessage(r.displayName, r.firmName) });

    if (result.status === "error") {
      // Release the marker so a later run can retry today.
      await deps.db.processedEvent
        .delete({ where: { consumer_eventId: { consumer, eventId } } })
        .catch(() => {});
      summary.errors++;
    } else {
      if (result.status === "sent") summary.sent++;
      else summary.skipped++;
    }

    await audit?.({ firmId: r.firmId, contactId: r.id, status: result.status, providerRef: result.providerRef });
  }

  return summary;
}
