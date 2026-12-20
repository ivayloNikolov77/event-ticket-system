
import { z } from "zod";

export const eventIdParamsSchema = z.object({
  eventId: z.uuid(),
});

export const reserveTicketsSchema = z.object({
  bookingId: z.uuid(),
  userId: z.uuid(),
  quantity: z.number().int().positive(),
});

export type ReserveTicketsInput = z.infer<
  typeof reserveTicketsSchema
>;
