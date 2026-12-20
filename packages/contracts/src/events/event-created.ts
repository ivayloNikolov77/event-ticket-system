import { z } from "zod";

export const EventCreatedEventSchema = z.object({
  eventType: z.literal("event.created"),
  version: z.literal(1),
  occurredAt: z.string().datetime(),

  data: z.object({
    eventId: z.string().uuid(),
    title: z.string().min(1),
    category: z.string().min(1),
    location: z.string().min(1),
    startDate: z.string().datetime(),
    price: z.number().nonnegative(),
  }),
});

export type EventCreatedEvent = z.infer<
  typeof EventCreatedEventSchema
>;