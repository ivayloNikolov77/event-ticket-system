
import { randomUUID, createHash } from "node:crypto";
import { Prisma } from "../../generated/prisma/client.js";
import {
  createPendingBooking,
  findIdempotencyRecord,
  confirmBooking,
  failBooking,
} from "./booking.repository.js";
import {
  getEvent,
  reserveEventTickets,
  releaseEventTickets,
  EventServiceError,
} from "../../clients/event-service.client.js";
import { logger } from "../../config/logger.js";
import {
  findBookingsByUserId,
  findBookingById,
  cancelBookingWithOutbox,
} from "./booking.repository.js";
import type { CreateBookingInput } from "./booking.schema.js";

export class BookingServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "BookingServiceError";
  }
}

function createRequestHash(
  input: CreateBookingInput,
  userId: string,
): string {
  return createHash("sha256")
    .update(JSON.stringify({
      userId,
      eventId: input.eventId,
      quantity: input.quantity,
    }))
    .digest("hex");
}

function resolveExistingBooking(
  record: NonNullable<Awaited<ReturnType<typeof findIdempotencyRecord>>>,
  requestHash: string,
) {
  if (record.requestHash !== requestHash) {
    throw new BookingServiceError(
      "Idempotency key was already used with a different request",
      409,
    );
  }

  if (!record.booking) {
    throw new BookingServiceError(
      "The previous booking record is unavailable",
      500,
    );
  }

  if (record.booking.status === "CONFIRMED") {
    return { booking: record.booking, replayed: true };
  }

  if (record.booking.status === "PENDING") {
    throw new BookingServiceError(
      "This booking request is still being processed",
      409,
    );
  }

  throw new BookingServiceError(
    "The previous booking attempt failed or was cancelled. Use a new idempotency key.",
    409,
  );
}

export async function createBooking(
  input: CreateBookingInput,
  userId: string,
  idempotencyKey: string,
) {
  const requestHash = createRequestHash(input, userId);

  // 1. Check whether this request has already been processed.
  const existing = await findIdempotencyRecord(
    userId,
    idempotencyKey,
  );

  if (existing) {
    return resolveExistingBooking(existing, requestHash);
  }

  // 2. Fetch event details, including the authoritative ticket price.
  const event = await getEvent(input.eventId);

  // 3. Create a PENDING booking and claim the idempotency key.
  const bookingId = randomUUID();

  let booking: Awaited<ReturnType<typeof createPendingBooking>>;

  try {
    booking = await createPendingBooking({
      bookingId,
      userId: userId,
      eventId: input.eventId,
      quantity: input.quantity,
      unitPrice: event.price,
      idempotencyKey,
      requestHash,
    });
  } catch (error) {
    // Another concurrent request may have claimed this key first.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const concurrentRecord = await findIdempotencyRecord(
        userId,
        idempotencyKey,
      );

      if (concurrentRecord) {
        return resolveExistingBooking(concurrentRecord, requestHash);
      }
    }

    throw error;
  }

  // 4. Reserve tickets in the Event Service.
  let reservation;

  try {
    reservation = await reserveEventTickets({
      eventId: input.eventId,
      bookingId: booking.id,
      userId: userId,
      quantity: input.quantity,
    });
  } catch (error) {
    // A 4xx response means Event Service rejected the reservation.
    if (
      error instanceof EventServiceError &&
      error.statusCode >= 400 &&
      error.statusCode < 500
    ) {
      await failBooking(booking.id);

      throw new BookingServiceError(
        error.message,
        error.statusCode,
      );
    }

    // A network error or 5xx may mean the reservation succeeded
    // but its response was lost. Keep PENDING for later reconciliation.
    logger.error(
      { err: error, bookingId: booking.id },
      "Ticket reservation outcome is uncertain",
    );

    throw new BookingServiceError(
      "Reservation outcome is uncertain. Retry using the same idempotency key.",
      503,
    );
  }

  // 5. Confirm the booking and publish its outbox event atomically.
  try {
    const confirmedBooking = await confirmBooking(
      booking.id,
      reservation.id,
    );

    return { booking: confirmedBooking, replayed: false };
  } catch (error) {
    logger.error(
      { err: error, bookingId: booking.id },
      "Failed to confirm booking; attempting compensation",
    );

    // 6. Release the inventory if booking confirmation fails.
    try {
      await releaseEventTickets({
        eventId: input.eventId,
        bookingId: booking.id,
      });

      await failBooking(booking.id);
    } catch (compensationError) {
      logger.error(
        {
          err: compensationError,
          bookingId: booking.id,
        },
        "Booking compensation failed; manual reconciliation may be required",
      );

      throw new BookingServiceError(
        "Booking confirmation failed and ticket release could not be verified",
        503,
      );
    }

    throw new BookingServiceError(
      "Booking confirmation failed. The ticket reservation was released.",
      500,
    );
  }
}


export async function cancelBooking(bookingId: string, userId: string) {
  // 1. Find the booking.
  const booking = await findBookingById(bookingId, userId);

  if (booking?.userId !== userId) {
    throw new BookingServiceError("Booking not found", 404);
  }

  if (!booking) {
    throw new BookingServiceError("Booking not found", 404);
  }

  // 2. Handle repeated cancellation requests.
  if (booking.status === "CANCELLED") {
    return {
      booking,
      replayed: true,
    };
  }

  // 3. Only confirmed bookings can be cancelled.
  if (booking.status !== "CONFIRMED") {
    throw new BookingServiceError(
      `Cannot cancel a booking with status ${booking.status}`,
      409,
    );
  }

  // 4. Release the tickets in Event Service.
  try {
    await releaseEventTickets({
      eventId: booking.eventId,
      bookingId: booking.id,
    });
  } catch (error) {
    logger.error(
      { err: error, bookingId },
      "Failed to release tickets during cancellation",
    );

    if (error instanceof EventServiceError) {
      throw new BookingServiceError(
        "Could not release reserved tickets",
        error.statusCode >= 500 ? 503 : error.statusCode,
      );
    }

    throw new BookingServiceError(
      "Could not release reserved tickets",
      503,
    );
  }

  // 5. Mark the booking as cancelled and create the outbox event.
  const result = await cancelBookingWithOutbox(bookingId, userId);

  return {
    booking: result.booking,
    replayed: result.kind === "already_cancelled",
  };
}

export async function getUserBookings(userId: string) {
  return findBookingsByUserId(userId);
}