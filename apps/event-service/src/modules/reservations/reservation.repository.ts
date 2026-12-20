import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../config/database.js";
import { invalidateEventListCache } from "../../config/redis-cache.js";

interface ReserveTicketsInput {
  bookingId: string;
  userId: string;
  eventId: string;
  quantity: number;
}

type Reservation = NonNullable<
  Awaited<ReturnType<typeof prisma.ticketReservation.findUnique>>
>;

export type ReserveTicketsResult =
  | { kind: "reserved"; reservation: Reservation }
  | { kind: "already_reserved"; reservation: Reservation }
  | { kind: "reservation_released"; reservation: Reservation }
  | { kind: "booking_id_conflict" }
  | { kind: "event_not_found" }
  | { kind: "insufficient_inventory"; availableTickets: number };

function resolveExistingReservation(
  reservation: Reservation,
  input: ReserveTicketsInput,
): ReserveTicketsResult {
  // A booking ID cannot be reused with different reservation details.
  if (
    reservation.eventId !== input.eventId ||
    reservation.userId !== input.userId ||
    reservation.quantity !== input.quantity
  ) {
    return { kind: "booking_id_conflict" };
  }

  if (reservation.status === "RELEASED") {
    return { kind: "reservation_released", reservation };
  }

  return { kind: "already_reserved", reservation };
}

export async function reserveTickets(
  input: ReserveTicketsInput,
): Promise<ReserveTicketsResult> {
  // Fast path: check whether this booking already has a reservation.
  const existing = await prisma.ticketReservation.findUnique({
    where: { bookingId: input.bookingId },
  });

  if (existing) {
    return resolveExistingReservation(existing, input);
  }

  try {
    const result = await prisma.$transaction<ReserveTicketsResult>(async (tx) => {
      // Atomically check and decrement available inventory.
      const updateResult = await tx.event.updateMany({
        where: {
          id: input.eventId,
          availableTickets: {
            gte: input.quantity,
          },
        },
        data: {
          availableTickets: {
            decrement: input.quantity,
          },
        },
      });

      if (updateResult.count === 0) {
        const existingReservation =
          await tx.ticketReservation.findUnique({
            where: { bookingId: input.bookingId },
          });

        if (existingReservation) {
          return resolveExistingReservation(
            existingReservation,
            input,
          );
        }

        const event = await tx.event.findUnique({
          where: { id: input.eventId },
          select: { availableTickets: true },
        });

        if (!event) {
          return { kind: "event_not_found" };
        }

        return {
          kind: "insufficient_inventory",
          availableTickets: event.availableTickets,
        };
      }

      const reservation = await tx.ticketReservation.create({
        data: {
          bookingId: input.bookingId,
          userId: input.userId,
          eventId: input.eventId,
          quantity: input.quantity,
        },
      });

      return {
        kind: "reserved",
        reservation,
      };
    });

    // Invalidate only after a successful transaction.
    if (result.kind === "reserved") {
      await invalidateEventListCache();
    }

    return result;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const existingReservation =
        await prisma.ticketReservation.findUnique({
          where: { bookingId: input.bookingId },
        });

      if (existingReservation) {
        return resolveExistingReservation(existingReservation, input);
      }
    }

    throw error;
  }
}

interface ReleaseTicketsInput {
  bookingId: string;
  eventId: string;
}

export type ReleaseTicketsResult =
  | { kind: "released"; reservation: Reservation }
  | { kind: "already_released"; reservation: Reservation }
  | { kind: "reservation_not_found" };

export async function releaseTickets(
  input: ReleaseTicketsInput,
): Promise<ReleaseTicketsResult> {
  const result = await prisma.$transaction<ReleaseTicketsResult>(async (tx) => {
    const reservation = await tx.ticketReservation.findUnique({
      where: { bookingId: input.bookingId },
    });

    if (!reservation || reservation.eventId !== input.eventId) {
      return { kind: "reservation_not_found" };
    }

    if (reservation.status === "RELEASED") {
      return { kind: "already_released", reservation };
    }

    const updateResult = await tx.ticketReservation.updateMany({
      where: {
        id: reservation.id,
        status: "ACTIVE",
      },
      data: {
        status: "RELEASED",
        releasedAt: new Date(),
      },
    });

    if (updateResult.count === 0) {
      const currentReservation = await tx.ticketReservation.findUniqueOrThrow({
        where: { id: reservation.id },
      });

      return {
        kind: "already_released",
        reservation: currentReservation,
      };
    }

    await tx.event.update({
      where: { id: reservation.eventId },
      data: {
        availableTickets: {
          increment: reservation.quantity,
        },
      },
    });

    const releasedReservation = await tx.ticketReservation.findUniqueOrThrow({
      where: { id: reservation.id },
    });

    return {
      kind: "released",
      reservation: releasedReservation,
    };
  });

  if (result.kind === "released") {
    await invalidateEventListCache();
  }

  return result;
}