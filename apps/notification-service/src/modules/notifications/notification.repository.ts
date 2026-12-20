import { prisma } from "../../config/database.js";

interface CreateNotificationInput {
  userId: string;
  type: "BOOKING_CONFIRMED" | "BOOKING_CANCELLED" | "NEW_EVENT_MATCH";
  title: string;
  message: string;
  eventId: string;
  bookingId?: string;
  sourceEventId: string;
}

export async function createNotification(input: CreateNotificationInput) {
  return prisma.notification.upsert({
    where: {
      sourceEventId: input.sourceEventId,
    },
    create: input,
    update: {},
  });
}

export async function findNotificationsByUserId(userId: string) {
  return prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
}

export async function markNotificationAsRead(
  notificationId: string,
  userId: string,
) {
  return prisma.notification.updateMany({
    where: {
      id: notificationId,
      userId,
      status: "UNREAD",
    },
    data: {
      status: "READ",
      readAt: new Date(),
    },
  });
}