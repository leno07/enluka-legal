import { Worker } from "bullmq";
import { connection } from "@/lib/queue";
import { prisma } from "@/lib/prisma";
import { evaluateBirthdaySms, renderBirthdayMessage } from "@/domain/communications";
import { HttpSmsProvider } from "@/lib/sms-provider";

const provider = new HttpSmsProvider({
  endpoint: process.env.SMS_API_URL!,
  apiKey: process.env.SMS_API_KEY!,
  senderId: process.env.SMS_SENDER_ID ?? "EnlukaLegal",
});

export const sendCommunicationWorker = new Worker(
  "send-communication",
  async (job) => {
    const candidate = await prisma.communicationCandidate.findUniqueOrThrow({ where: { id: job.data.candidateId } });
    if (!["CANDIDATE", "QUEUED"].includes(candidate.status)) return { skipped: true };

    const profile = await prisma.clientProfile.findFirstOrThrow({ where: { firmId: candidate.firmId, contactId: candidate.contactId } });
    const contact = await prisma.contact.findFirstOrThrow({ where: { firmId: candidate.firmId, id: candidate.contactId } });
    const consent = await prisma.communicationConsent.findUnique({
      where: { firmId_contactId_channel_purpose: { firmId: candidate.firmId, contactId: candidate.contactId, channel: "SMS", purpose: "LOYALTY" } },
    });

    const decision = evaluateBirthdaySms({
      firmId: candidate.firmId,
      contactId: candidate.contactId,
      preferredName: profile.preferredName ?? contact.firstName ?? "there",
      mobile: contact.mobile ?? "",
      localDate: new Date().toISOString().slice(0, 10),
      timeZone: profile.timeZone ?? "Europe/London",
      consentGranted: consent?.state === "GRANTED",
      loyaltySuppressed: profile.loyaltySuppressed,
      deceased: Boolean(profile.deceasedAt),
      restrictedMatter: Boolean(candidate.metadata && (candidate.metadata as Record<string, unknown>).restrictedMatter),
    });

    if (!decision.allowed) {
      await prisma.communicationCandidate.update({ where: { id: candidate.id }, data: { status: "SUPPRESSED", suppressionReason: decision.reason } });
      return { suppressed: decision.reason };
    }

    const template = await prisma.communicationTemplate.findUniqueOrThrow({ where: { id: candidate.templateId } });
    const firm = await prisma.firm.findUniqueOrThrow({ where: { id: candidate.firmId } });
    const body = renderBirthdayMessage(template.body, profile.preferredName ?? contact.firstName ?? "there", firm.name);
    const result = await provider.send({ to: decision.e164, body, idempotencyKey: candidate.dedupeKey });

    await prisma.communicationCandidate.update({
      where: { id: candidate.id },
      data: { status: "SENT", renderedBody: body, providerMessageId: result.providerMessageId },
    });
    return result;
  },
  { connection, concurrency: 10 },
);
