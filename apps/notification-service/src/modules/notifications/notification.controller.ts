import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import {
  getUserNotifications,
  markAsRead,
} from "./notification.service.js";

const uuidSchema = z.uuid();

export async function getNotifications(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = uuidSchema.parse(req.params.userId);

    const notifications = await getUserNotifications(userId);

    res.status(200).json({
      data: notifications,
    });
  } catch (error) {
    next(error);
  }
}

export async function markNotificationAsRead(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const notificationId = uuidSchema.parse(req.params.id);
    const userId = uuidSchema.parse(req.body.userId);

    await markAsRead(notificationId, userId);

    res.status(204).send();
  } catch (error) {
    next(error);
  }
}