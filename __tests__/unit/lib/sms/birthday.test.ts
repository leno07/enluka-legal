import { describe, it, expect } from "vitest";
import type { PrismaClient } from "@prisma/client";
import {
  birthdayMessage,
  findBirthdayRecipients,
  runBirthdayMessages,
  type BirthdayDeps,
} from "@/lib/sms/birthday";
import {
  createRestSmsProvider,
  disabledSmsProvider,
  isSmsEnabled,
  getConfiguredSmsProvider,
  type SmsMessage,
  type SmsProvider,
} from "@/lib/sms/provider";

/* eslint-disable @typescript-eslint/no-explicit-any */

interface FakeContact {
  id: string;
  firmId: string;
  displayName: string;
  phone: string | null;
  dateOfBirth: Date | null;
  smsConsent: boolean;
  archivedAt: Date | null;
  firmName: string;
}

function makeDb(contacts: FakeContact[]) {
  const processed = new Set<string>();
  const key = (consumer: string, eventId: string) => `${consumer}::${eventId}`;
  const db = {
    contact: {
      findMany: async () => {
        return contacts
          .filter(
            (c) =>
              c.archivedAt === null &&
              c.smsConsent === true &&
              c.phone !== null &&
              c.dateOfBirth !== null,
          )
          .map((c) => ({
            id: c.id,
            firmId: c.firmId,
            displayName: c.displayName,
            phone: c.phone,
            dateOfBirth: c.dateOfBirth,
            firm: { name: c.firmName },
          }));
      },
    },
    processedEvent: {
      create: async ({ data }: any) => {
        const k = key(data.consumer, data.eventId);
        if (processed.has(k)) {
          const err: any = new Error("unique");
          err.code = "P2002";
          throw err;
        }
        processed.add(k);
        return { consumer: data.consumer, eventId: data.eventId };
      },
      delete: async ({ where }: any) => {
        processed.delete(key(where.consumer_eventId.consumer, where.consumer_eventId.eventId));
        return {};
      },
    },
    _processed: processed,
  };
  return db as unknown as PrismaClient & { _processed: Set<string> };
}

const baseContact = (over: Partial<FakeContact>): FakeContact => ({
  id: "c1",
  firmId: "firm-a",
  displayName: "Ada Lovelace",
  phone: "+2348000000000",
  dateOfBirth: new Date(Date.UTC(1990, 6, 26)),
  smsConsent: true,
  archivedAt: null,
  firmName: "Enluka Chambers",
  ...over,
});

const today = new Date(Date.UTC(2026, 6, 26)); // 26 July 2026

function recordingProvider(): { provider: SmsProvider; sent: SmsMessage[] } {
  const sent: SmsMessage[] = [];
  const provider = createRestSmsProvider("test", async (m) => {
    sent.push(m);
    return "ok";
  });
  return { provider, sent };
}

describe("birthdayMessage", () => {
  it("greets by first name and names the firm", () => {
    expect(birthdayMessage("Ada Lovelace", "Enluka Chambers")).toBe(
      "Happy birthday, Ada! Warm wishes from all of us at Enluka Chambers.",
    );
  });

  it("falls back gracefully when the name is empty", () => {
    expect(birthdayMessage("   ", "Enluka")).toContain("Happy birthday, there!");
  });
});

describe("findBirthdayRecipients", () => {
  it("returns only contacts whose birthday is today", async () => {
    const db = makeDb([
      baseContact({ id: "match", dateOfBirth: new Date(Date.UTC(1988, 6, 26)) }),
      baseContact({ id: "other-day", dateOfBirth: new Date(Date.UTC(1988, 6, 25)) }),
      baseContact({ id: "other-month", dateOfBirth: new Date(Date.UTC(1988, 5, 26)) }),
    ]);
    const deps: BirthdayDeps = { db };
    const recipients = await findBirthdayRecipients(deps, today);
    expect(recipients.map((r) => r.id)).toEqual(["match"]);
    expect(recipients[0].firmName).toBe("Enluka Chambers");
  });

  it("ignores a Feb 29 birthday on a non-leap 28 Feb", async () => {
    const feb28 = new Date(Date.UTC(2026, 1, 28));
    const db = makeDb([baseContact({ id: "leap", dateOfBirth: new Date(Date.UTC(2000, 1, 29)) })]);
    const recipients = await findBirthdayRecipients({ db }, feb28);
    expect(recipients).toHaveLength(0);
  });
});

describe("runBirthdayMessages", () => {
  it("sends one message per birthday contact and counts it", async () => {
    const db = makeDb([baseContact({ id: "c1" })]);
    const { provider, sent } = recordingProvider();
    const summary = await runBirthdayMessages({ db }, provider, today);
    expect(summary).toEqual({ considered: 1, sent: 1, skipped: 0, errors: 0 });
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("+2348000000000");
  });

  it("is idempotent: a second run the same day sends nothing", async () => {
    const db = makeDb([baseContact({ id: "c1" })]);
    const { provider, sent } = recordingProvider();
    await runBirthdayMessages({ db }, provider, today);
    const second = await runBirthdayMessages({ db }, provider, today);
    expect(second).toEqual({ considered: 1, sent: 0, skipped: 1, errors: 0 });
    expect(sent).toHaveLength(1);
  });

  it("releases the marker on provider error so a later run can retry", async () => {
    const db = makeDb([baseContact({ id: "c1" })]);
    let attempts = 0;
    const flaky = createRestSmsProvider("flaky", async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("network");
      return "ok";
    });
    const first = await runBirthdayMessages({ db }, flaky, today);
    expect(first).toEqual({ considered: 1, sent: 0, skipped: 0, errors: 1 });
    expect(db._processed.size).toBe(0);
    const second = await runBirthdayMessages({ db }, flaky, today);
    expect(second.sent).toBe(1);
  });

  it("records audit callbacks without exposing the phone or body", async () => {
    const db = makeDb([baseContact({ id: "c1" })]);
    const { provider } = recordingProvider();
    const events: Array<Record<string, unknown>> = [];
    await runBirthdayMessages({ db }, provider, today, async (e) => {
      events.push(e as unknown as Record<string, unknown>);
    });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ firmId: "firm-a", contactId: "c1", status: "sent" });
    expect(JSON.stringify(events[0])).not.toContain("+2348000000000");
  });

  it("skips through the disabled provider without error", async () => {
    const db = makeDb([baseContact({ id: "c1" })]);
    const summary = await runBirthdayMessages({ db }, disabledSmsProvider, today);
    expect(summary).toEqual({ considered: 1, sent: 0, skipped: 1, errors: 0 });
  });
});

describe("sms provider", () => {
  it("isSmsEnabled reads the SMS_ENABLED flag", () => {
    expect(isSmsEnabled({ SMS_ENABLED: "true" })).toBe(true);
    expect(isSmsEnabled({ SMS_ENABLED: "1" })).toBe(true);
    expect(isSmsEnabled({})).toBe(false);
    expect(isSmsEnabled({ SMS_ENABLED: "false" })).toBe(false);
  });

  it("getConfiguredSmsProvider returns the disabled provider when SMS is off", async () => {
    const provider = getConfiguredSmsProvider({});
    const result = await provider.send({ to: "x", body: "y" });
    expect(result.status).toBe("skipped");
  });

  it("createRestSmsProvider reports an error status when the transport throws", async () => {
    const provider = createRestSmsProvider("boom", async () => {
      throw new Error("down");
    });
    const result = await provider.send({ to: "x", body: "y" });
    expect(result.status).toBe("error");
  });
});
