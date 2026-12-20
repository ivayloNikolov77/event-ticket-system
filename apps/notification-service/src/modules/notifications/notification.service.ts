
import { AppError } from "../../utils/app-error.js";
import {
  findNotificationsByUserId,
  markNotificationAsRead,
} from "./notification.repository.js";

export async function getUserNotifications(userId: string) {
  return findNotificationsByUserId(userId);
}

export async function markAsRead(
  notificationId: string,
  userId: string,
) {
  const result = await markNotificationAsRead(
    notificationId,
    userId,
  );

  if (result.count === 0) {
    throw new AppError(
      "Notification not found or already read",
      404,
    );
  }
}
