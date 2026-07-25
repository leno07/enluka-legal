import type { PrismaClient } from "@/generated/prisma";

export async function runOnce<T>(args: {
  prisma: PrismaClient;
  consumer: string;
  eventId: string;
  work: () => Promise<T>;
}): Promise<T | undefined> {
  const existing = await args.prisma.processedEvent.findUnique({
    where: { consumer_eventId: { consumer: args.consumer, eventId: args.eventId } },
  });
  if (existing) return undefined;

  const result = await args.work();
  await args.prisma.processedEvent.create({ data: { consumer: args.consumer, eventId: args.eventId } });
  return result;
}
