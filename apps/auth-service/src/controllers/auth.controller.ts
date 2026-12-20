
import type { Request, Response, NextFunction } from "express";
import {
  AuthError,
  registerUser,
  loginUser,
  getUserById,
} from "../services/auth.service.js";
import {
  registerSchema,
  loginSchema,
} from "../validators/auth.validator.js";
import type { AuthenticatedRequest } from "../middleware/auth.middleware.js";

export async function register(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = registerSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        error: {
          message: "Invalid request",
          details: result.error.issues,
        },
      });
      return;
    }

    const user = await registerUser(
      result.data.email,
      result.data.password,
    );

    res.status(201).json({ user });
  } catch (error) {
    if (error instanceof AuthError) {
      res.status(error.statusCode).json({
        error: { message: error.message },
      });
      return;
    }

    next(error);
  }
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = loginSchema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json({
        error: {
          message: "Invalid request",
          details: result.error.issues,
        },
      });
      return;
    }

    const data = await loginUser(
      result.data.email,
      result.data.password,
    );

    res.status(200).json(data);
  } catch (error) {
    if (error instanceof AuthError) {
      res.status(error.statusCode).json({
        error: { message: error.message },
      });
      return;
    }

    next(error);
  }
}

export async function me(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.userId) {
      res.status(401).json({
        error: { message: "Authentication required" },
      });
      return;
    }

    const user = await getUserById(req.userId);
    res.status(200).json({ user });
  } catch (error) {
    if (error instanceof AuthError) {
      res.status(error.statusCode).json({
        error: { message: error.message },
      });
      return;
    }

    next(error);
  }
}
