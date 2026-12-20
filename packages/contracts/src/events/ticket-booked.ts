
import { z } from "zod";

export const TicketBookedEventSchema = z.object({
  eventId: z.uuid(),
  eventType: z.literal("ticket.booked"),
  version: z.literal(1),
  occurredAt: z.string().datetime(),

  data: z.object({
    bookingId: z.string().uuid(),
    userId: z.string().uuid(),
    eventId: z.string().uuid(),
    quantity: z.number().int().positive(),
  }),
});

export type TicketBookedEvent = z.infer<
  typeof TicketBookedEventSchema
>;
