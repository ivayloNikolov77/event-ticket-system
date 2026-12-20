
import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { BookingServiceError } from "../modules/bookings/booking.service.js";
import { logger } from "../config/logger.js";

export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      error: {
        message: "Validation failed",
        details: error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (error instanceof BookingServiceError) {
    res.status(error.statusCode).json({
      error: { message: error.message },
    });
    return;
  }

  logger.error(
    { err: error, method: req.method, path: req.originalUrl },
    "Unhandled application error",
  );

  res.status(500).json({
    error: { message: "Internal server error" },
  });
}
