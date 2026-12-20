import { z } from "zod";

export const createEventSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().max(2000).optional(),
  category: z.string().trim().min(2).max(100),
  location: z.string().trim().min(2).max(200),
  startDate: z.iso.datetime(),
  endDate: z.iso.datetime().optional(),
  price: z.number().nonnegative(),
  totalTickets: z.number().int().positive(),
}).refine(
  (data) =>
    !data.endDate || new Date(data.endDate) > new Date(data.startDate),
  {
    message: "End date must be after start date",
    path: ["endDate"],
  },
);

export const getEventsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),

  category: z.string().trim().min(1).optional(),
  location: z.string().trim().min(1).optional(),

  startDateFrom: z.iso.datetime().optional(),
  startDateTo: z.iso.datetime().optional(),

  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
}).refine(
  (data) =>
    data.minPrice === undefined ||
    data.maxPrice === undefined ||
    data.minPrice <= data.maxPrice,
  {
    message: "minPrice cannot be greater than maxPrice",
    path: ["minPrice"],
  },
).refine(
  (data) =>
    !data.startDateFrom ||
    !data.startDateTo ||
    new Date(data.startDateFrom) <= new Date(data.startDateTo),
  {
    message: "startDateFrom must be before or equal to startDateTo",
    path: ["startDateFrom"],
  },
);

export type GetEventsQuery = z.infer<typeof getEventsQuerySchema>;
export type CreateEventInput = z.infer<typeof createEventSchema>;