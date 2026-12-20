import { z } from "zod";

export const TicketCancelledEventSchema = z.object({
  eventId: z.uuid(),
  eventType: z.literal("ticket.cancelled"),
  version: z.literal(1),
  occurredAt: z.string().datetime(),

  data: z.object({
    bookingId: z.string().uuid(),
    userId: z.string().uuid(),
    eventId: z.string().uuid(),
    quantity: z.number().int().positive(),
  }),
});

export type TicketCancelledEvent = z.infer<
  typeof TicketCancelledEventSchema
>;