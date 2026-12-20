import { z } from "zod";

export const EventRecommendationEventSchema = z.object({
  eventType: z.literal("event.recommendation"),
  version: z.literal(1),
  eventId: z.string().uuid(),
  occurredAt: z.string().datetime(),

  data: z.object({
    userId: z.string().uuid(),
    eventId: z.string().uuid(),
    title: z.string().min(1),
    category: z.string().min(1),
    location: z.string().min(1),
    startDate: z.string().datetime(),
    price: z.number().nonnegative(),
  }),
});

export type EventRecommendationEvent = z.infer<
  typeof EventRecommendationEventSchema
>;