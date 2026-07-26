import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { prisma } from "@/lib/prisma";

const Body = z.object({ contactId: z.string(), scheduledFor: z.string().datetime().optional() });

export async function POST(request: Request) {
  const auth = await requireUser(request);
  const body = Body.parse(await request.json());
  const profile = await prisma.clientProfile.findFirstOrThrow({ where: { firmId: auth.firmId, contactId: body.contactId } });
  const template = await prisma.communicationTemplate.findFirstOrThrow({
    where: { firmId: auth.firmId, key: "birthday-client", channel: "SMS", purpose: "LOYALTY", active: true },
    orderBy: { version: "desc" },
  });
  const year = new Date().getFullYear();
  const dedupeKey = `${auth.firmId}:${body.contactId}:birthday:${year}`;
  const record = await prisma.communicationCandidate.upsert({
    where: { firmId_dedupeKey: { firmId: auth.firmId, dedupeKey } },
    update: {},
    create: {
      firmId: auth.firmId,
      contactId: profile.contactId,
      templateId: template.id,
      purpose: "LOYALTY",
      channel: "SMS",
      status: body.scheduledFor ? "QUEUED" : "CANDIDATE",
      scheduledFor: body.scheduledFor ? new Date(body.scheduledFor) : null,
      dedupeKey,
    },
  });
  return NextResponse.json(record, { status: 201 });
}
