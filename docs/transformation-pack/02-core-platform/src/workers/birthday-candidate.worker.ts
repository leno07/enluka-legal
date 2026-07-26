import { Worker } from "bullmq";
import { prisma } from "@/lib/prisma";
import { connection } from "@/lib/queue";

export const birthdayCandidateWorker = new Worker(
  "birthday-candidates",
  async (job) => {
    const { runDate } = job.data as { runDate: string };
    // Query by month/day using a database-safe expression in the actual repository.
    // Keep the selection in SQL for scale and return only the required fields.
    const clients = await prisma.$queryRaw<Array<{
      firm_id: string; contact_id: string; preferred_name: string; mobile: string; time_zone: string;
    }>>`
      SELECT cp.firm_id, cp.contact_id, cp.preferred_name, c.mobile, COALESCE(cp.time_zone, 'Europe/London') AS time_zone
      FROM client_profiles cp
      JOIN contacts c ON c.id = cp.contact_id AND c.firm_id = cp.firm_id
      WHERE cp.date_of_birth IS NOT NULL
        AND EXTRACT(MONTH FROM cp.date_of_birth) = EXTRACT(MONTH FROM ${new Date(runDate)}::date)
        AND EXTRACT(DAY FROM cp.date_of_birth) = EXTRACT(DAY FROM ${new Date(runDate)}::date)
        AND cp.deceased_at IS NULL
        AND cp.loyalty_suppressed = false
    `;

    for (const client of clients) {
      await prisma.outboxEvent.create({
        data: {
          firmId: client.firm_id,
          aggregateType: "contact",
          aggregateId: client.contact_id,
          eventType: "client.birthday-candidate.v1",
          payload: { ...client, runDate },
        },
      });
    }
    return { candidates: clients.length };
  },
  { connection, concurrency: 1 },
);
