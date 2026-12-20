
import { z } from "zod";
import { env } from "../config/env.js";

const reservationSchema = z.object({
  id: z.uuid(),
  bookingId: z.uuid(),
  userId: z.uuid(),
  eventId: z.uuid(),
  quantity: z.number().int().positive(),
  status: z.enum(["ACTIVE", "RELEASED"]),
  createdAt: z.iso.datetime(),
  releasedAt: z.iso.datetime().nullable(),
});

const eventSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  category: z.string(),
  location: z.string(),
  startDate: z.iso.datetime(),
  endDate: z.iso.datetime().nullable(),
  price: z.union([z.string(), z.number()]).transform(String),
  totalTickets: z.number().int(),
  availableTickets: z.number().int(),
});

export type Reservation = z.infer<typeof reservationSchema>;
export type EventDetails = z.infer<typeof eventSchema>;

export class EventServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "EventServiceError";
  }
}

async function request(
  path: string,
  options: RequestInit,
): Promise<Reservation> {
  const response = await fetch(`${env.EVENT_SERVICE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
    signal: AbortSignal.timeout(5_000),
  });

  const responseBody: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof responseBody === "object" &&
      responseBody !== null &&
      "error" in responseBody &&
      typeof responseBody.error === "object" &&
      responseBody.error !== null &&
      "message" in responseBody.error &&
      typeof responseBody.error.message === "string"
        ? responseBody.error.message
        : `Event Service request failed with status ${response.status}`;

    throw new EventServiceError(message, response.status);
  }

  const parsed = z.object({
    data: reservationSchema,
  }).safeParse(responseBody);

  if (!parsed.success) {
    throw new Error("Invalid response received from Event Service");
  }

  return parsed.data.data;
}

export async function reserveEventTickets(input: {
  eventId: string;
  bookingId: string;
  userId: string;
  quantity: number;
}): Promise<Reservation> {
  return request(
    `/events/${input.eventId}/reservations`,
    {
      method: "POST",
      body: JSON.stringify({
        bookingId: input.bookingId,
        userId: input.userId,
        quantity: input.quantity,
      }),
    },
  );
}

export async function releaseEventTickets(input: {
  eventId: string;
  bookingId: string;
}): Promise<Reservation> {
  return request(
    `/events/${input.eventId}/reservations/release`,
    {
      method: "POST",
      body: JSON.stringify({
        bookingId: input.bookingId,
      }),
    },
  );
}

export async function getEvent(eventId: string): Promise<EventDetails> {
  const response = await fetch(
    `${env.EVENT_SERVICE_URL}/events/${eventId}`,
    { signal: AbortSignal.timeout(5_000) },
  );

  const responseBody: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new EventServiceError(
      `Event Service returned HTTP ${response.status}`,
      response.status,
    );
  }

  const parsed = z.object({ data: eventSchema }).safeParse(responseBody);

  if (!parsed.success) {
    throw new Error("Invalid event details received from Event Service");
  }

  return parsed.data.data;
}