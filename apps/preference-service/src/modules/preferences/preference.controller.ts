
import type { Request, Response, NextFunction } from "express";
import {
  replacePreferencesSchema,
  userIdSchema,
} from "./preference.schema.js";
import {
  getUserPreferences,
  saveUserPreferences,
} from "./preference.service.js";

export async function getPreferences(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = userIdSchema.parse(req.params.userId);

    const preferences = await getUserPreferences(userId);

    res.status(200).json({ data: preferences });
  } catch (error) {
    next(error);
  }
}

export async function putPreferences(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = userIdSchema.parse(req.params.userId);
    const input = replacePreferencesSchema.parse(req.body);

    const preferences = await saveUserPreferences(userId, input);

    res.status(200).json({ data: preferences });
  } catch (error) {
    next(error);
  }
}
