import { z } from "zod";

export const EventUpdatedEventSchema = z.object({
  eventType: z.literal("event.updated"),
  version: z.literal(1),
  occurredAt: z.string().datetime(),

  data: z.object({
    eventId: z.string().uuid(),
    changes: z.array(
      z.enum([
        "title",
        "category",
        "location",
        "startDate",
        "price",
      ]),
    ).min(1),
  }),
});

export type EventUpdatedEvent = z.infer<
  typeof EventUpdatedEventSchema
>;