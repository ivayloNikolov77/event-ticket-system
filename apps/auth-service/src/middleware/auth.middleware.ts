
import type { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../utils/jwt.js";

export interface AuthenticatedRequest extends Request {
  userId?: string;
}

export async function authenticate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    res.status(401).json({
      error: { message: "Authentication required" },
    });
    return;
  }

  const token = authorization.slice(7);

  try {
    const { userId } = await verifyAccessToken(token);
    req.userId = userId;
    next();
  } catch {
    res.status(401).json({
      error: { message: "Invalid or expired access token" },
    });
  }
}
