import { z } from "zod";

export const DomainEventSchema = z.object({
  id: z.string(),
  type: z.string().min(3),
  occurredAt: z.string().datetime(),
  firmId: z.string().nullable(),
  aggregate: z.object({ type: z.string(), id: z.string() }),
  payload: z.record(z.string(), z.unknown()),
  correlationId: z.string().optional(),
  causationId: z.string().optional(),
});

export type DomainEvent = z.infer<typeof DomainEventSchema>;

export const EventTypes = {
  MATTER_CREATED: "matter.created.v1",
  COURT_ORDER_UPLOADED: "court-order.uploaded.v1",
  DIRECTIONS_CONFIRMED: "directions.confirmed.v1",
  DEADLINE_DUE_SOON: "deadline.due-soon.v1",
  CLIENT_BIRTHDAY_CANDIDATE: "client.birthday-candidate.v1",
  COMMUNICATION_QUEUED: "communication.queued.v1",
  COMMUNICATION_DELIVERED: "communication.delivered.v1",
  INVOICE_ISSUED: "invoice.issued.v1",
} as const;
