import { z } from "zod";

export const createBookingSchema = z.object({
  eventId: z.uuid(),
  quantity: z.number().int().positive().max(10),
});

export type CreateBookingInput = z.infer<
  typeof createBookingSchema
>;

export const idempotencyKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(255);