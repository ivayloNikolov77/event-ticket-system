
import { z } from "zod";
import type { Request, Response } from "express";
import {
  eventIdParamsSchema,
  reserveTicketsSchema,
} from "./reservation.schema.js";
import { reserveTickets, releaseTickets } from "./reservation.repository.js";

export async function reserveTicketsController(
  req: Request,
  res: Response,
): Promise<void> {
  const { eventId } = eventIdParamsSchema.parse(req.params);
  const input = reserveTicketsSchema.parse(req.body);

  const result = await reserveTickets({
    ...input,
    eventId,
  });

  switch (result.kind) {
    case "reserved":
      res.status(201).json({
        data: result.reservation,
      });
      return;

    case "already_reserved":
      res.status(200).json({
        data: result.reservation,
        message: "Tickets were already reserved for this booking",
      });
      return;

    case "booking_id_conflict":
      res.status(409).json({
        error: {
          message: "This booking ID is already associated with a different reservation",
        },
      });
      return;

    case "reservation_released":
      res.status(409).json({
        error: {
          message: "This reservation was already released and cannot be reused",
        },
      });
      return;

    case "event_not_found":
      res.status(404).json({
        error: {
          message: "Event not found",
        },
      });
      return;

    case "insufficient_inventory":
      res.status(409).json({
        error: {
          message: "Not enough tickets available",
          availableTickets: result.availableTickets,
        },
      });
      return;
  }
}

export async function releaseTicketsController(
  req: Request,
  res: Response,
): Promise<void> {
  const { eventId } = eventIdParamsSchema.parse(req.params);

  const bookingId = z.uuid().parse(req.body.bookingId);

  const result = await releaseTickets({
    bookingId,
    eventId,
  });

  switch (result.kind) {
    case "released":
      res.status(200).json({
        data: result.reservation,
        message: "Reservation released successfully",
      });
      return;

    case "already_released":
      res.status(200).json({
        data: result.reservation,
        message: "Reservation was already released",
      });
      return;

    case "reservation_not_found":
      res.status(404).json({
        error: {
          message: "Reservation not found",
        },
      });
      return;
  }
}
