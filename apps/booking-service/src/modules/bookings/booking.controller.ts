
import type { Request, Response, NextFunction } from "express";
import {
  createBookingSchema,
  idempotencyKeySchema,
} from "./booking.schema.js";
import { getUserBookings, createBooking, cancelBooking } from "./booking.service.js";
import { z } from "zod";

function getAuthenticatedUserId(req: Request): string | null {
  const result = z.uuid().safeParse(req.header("x-user-id"));
  return result.success ? result.data : null;
}

export async function createBookingController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);

    if (!userId) {
      res.status(401).json({
        error: { message: "Authentication required" },
      });
      return;
    }

    const input = createBookingSchema.parse(req.body);

    const idempotencyKey = idempotencyKeySchema.parse(
      req.header("Idempotency-Key"),
    );

    const result = await createBooking(
      input,
      userId,
      idempotencyKey,
    );

    res.status(result.replayed ? 200 : 201).json({
      data: result.booking,
      meta: {
        replayed: result.replayed,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function cancelBookingController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);

    if (!userId) {
      res.status(401).json({
        error: { message: "Authentication required" },
      });
      return;
    }

    const { bookingId } = z.object({
      bookingId: z.uuid(),
    }).parse(req.params);

    const result = await cancelBooking(bookingId, userId);

    res.status(200).json({
      data: result.booking,
      meta: {
        replayed: result.replayed,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getUserBookingsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);

    if (!userId) {
      res.status(401).json({
        error: { message: "Authentication required" },
      });
      return;
    }

    const bookings = await getUserBookings(userId);

    res.status(200).json({
      data: bookings,
    });
  } catch (error) {
    next(error);
  }
}