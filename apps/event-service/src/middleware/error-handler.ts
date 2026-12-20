
import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/app-error.js";
import { logger } from "../config/logger.js";

export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  // If headers have already been sent, delegate to Express.
  if (res.headersSent) {
    next(error);
    return;
  }

  // Handle request validation errors.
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

  // Handle expected application errors.
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: {
        message: error.message,
      },
    });
    return;
  }

  // Log unexpected errors internally.
  logger.error(
    {
      err: error,
      method: req.method,
      path: req.originalUrl,
    },
    "Unhandled application error",
  );

  // Never expose internal stack traces to API consumers.
  res.status(500).json({
    error: {
      message: "Internal server error",
    },
  });
}
