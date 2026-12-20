
import { randomUUID } from "node:crypto";
import { Prisma } from "../../generated/prisma/client.js";
import { TicketBookedEventSchema, TicketCancelledEventSchema  } from "@event-ticket-system/contracts";
import { prisma } from "../../config/database.js";

export interface CreatePendingBookingInput {
  bookingId: string;
  userId: string;
  eventId: string;
  quantity: number;
  unitPrice: string;
  idempotencyKey: string;
  requestHash: string;
}

export async function findIdempotencyRecord(
  userId: string,
  key: string,
) {
  return prisma.idempotencyKey.findUnique({
    where: {
      userId_key: { userId, key },
    },
    include: {
      booking: true,
    },
  });
}

export async function createPendingBooking(
  input: CreatePendingBookingInput,
) {
  return prisma.$transaction(async (tx) => {
    const unitPrice = new Prisma.Decimal(input.unitPrice);

    return tx.booking.create({
      data: {
        id: input.bookingId,
        userId: input.userId,
        eventId: input.eventId,
        quantity: input.quantity,
        unitPrice,
        totalAmount: unitPrice.mul(input.quantity),
        status: "PENDING",
        idempotencyRecord: {
          create: {
            userId: input.userId,
            key: input.idempotencyKey,
            requestHash: input.requestHash,
          },
        },
      },
    });
  });
}

export async function confirmBooking(
  bookingId: string,
  reservationId: string,
) {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: "CONFIRMED",
        reservationId,
      },
    });

    const event = TicketBookedEventSchema.parse({
      eventId: randomUUID(),
      eventType: "ticket.booked",
      version: 1,
      occurredAt: new Date().toISOString(),
      data: {
        bookingId: booking.id,
        userId: booking.userId,
        eventId: booking.eventId,
        quantity: booking.quantity,
      },
    });

    await tx.outboxMessage.create({
      data: {
        topic: "ticket.booked",
        messageKey: booking.id,
        payload: event as Prisma.InputJsonValue,
      },
    });

    return booking;
  });
}

export async function failBooking(bookingId: string) {
  return prisma.booking.update({
    where: { id: bookingId, status: "PENDING" },
    data: { status: "FAILED" },
  });
}


export async function findBookingById(
  bookingId: string,
  userId: string,
) {
  return prisma.booking.findFirst({
    where: {
      id: bookingId,
      userId,
    },
  });
}

export async function cancelBookingWithOutbox(
  bookingId: string,
  userId: string,
) {
  return prisma.$transaction(async (tx) => {
    // Atomically transition only this user's CONFIRMED booking.
    const updateResult = await tx.booking.updateMany({
      where: {
        id: bookingId,
        userId,
        status: "CONFIRMED",
      },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
      },
    });

    const booking = await tx.booking.findFirstOrThrow({
      where: {
        id: bookingId,
        userId,
      },
    });

    // Another request may already have cancelled this booking.
    if (updateResult.count === 0) {
      return {
        kind: "already_cancelled" as const,
        booking,
      };
    }

    const event = TicketCancelledEventSchema.parse({
      eventId: randomUUID(),
      eventType: "ticket.cancelled",
      version: 1,
      occurredAt: new Date().toISOString(),
      data: {
        bookingId: booking.id,
        userId: booking.userId,
        eventId: booking.eventId,
        quantity: booking.quantity,
      },
    });

    await tx.outboxMessage.create({
      data: {
        topic: "ticket.cancelled",
        messageKey: booking.id,
        payload: event as Prisma.InputJsonValue,
      },
    });

    return {
      kind: "cancelled" as const,
      booking,
    };
  });
}

export async function findBookingsByUserId(userId: string) {
  return prisma.booking.findMany({
    where: { userId },
    orderBy: {
      createdAt: "desc",
    },
  });
}