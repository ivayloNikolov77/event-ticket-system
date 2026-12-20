
import {
  EventCreatedEventSchema,
  EventRecommendationEventSchema,
  TicketBookedEventSchema,
  TicketCancelledEventSchema,
} from "@event-ticket-system/contracts";
import { kafka } from "../config/kafka.js";
import { logger } from "../config/logger.js";
import { createNotification } from "../modules/notifications/notification.repository.js";

const consumer = kafka.consumer({ groupId: "notification-service" });
let isRunning = false;

export async function startConsumer(): Promise<void> {
  await consumer.connect();

  logger.info("Kafka consumer connected");

  await consumer.subscribe({
    topic: "event.created",
    fromBeginning: true,
  });

  await consumer.subscribe({
    topic: "ticket.booked",
    fromBeginning: false,
  });

  await consumer.subscribe({
    topic: "ticket.cancelled",
    fromBeginning: false,
  });

  await consumer.subscribe({
    topic: "event.recommendation",
    fromBeginning: true,
  });

  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      if (!message.value) {
        logger.warn({ topic, partition }, "Received empty Kafka message");
        return;
      }

      const rawMessage: unknown = JSON.parse(message.value.toString());

      if (topic === "event.created") {
        const event = EventCreatedEventSchema.parse(rawMessage);

        logger.info(
          { eventId: event.data.eventId, title: event.data.title },
          "New event received",
        );
        return;
      }

      if (topic === "event.recommendation") {
        const event = EventRecommendationEventSchema.parse(rawMessage);

        const notification = await createNotification({
          userId: event.data.userId,
          type: "NEW_EVENT_MATCH",
          title: "New event matching your preferences",
          message: `${event.data.title} is coming to ${event.data.location}.`,
          eventId: event.data.eventId,
          sourceEventId: event.eventId,
        });

        logger.info(
          {
            notificationId: notification.id,
            sourceEventId: event.eventId,
            userId: event.data.userId,
          },
          "Event recommendation notification processed",
        );
        return;
      }

      if (topic === "ticket.booked") {
        const event = TicketBookedEventSchema.parse(rawMessage);

        const notification = await createNotification({
          userId: event.data.userId,
          type: "BOOKING_CONFIRMED",
          title: "Booking confirmed",
          message: `Your booking for event ${event.data.eventId} has been confirmed.`,
          eventId: event.data.eventId,
          bookingId: event.data.bookingId,
          sourceEventId: event.eventId,
        });

        logger.info(
          {
            notificationId: notification.id,
            sourceEventId: event.eventId,
            userId: event.data.userId,
          },
          "Booking confirmation notification processed",
        );
        return;
      }

      if (topic === "ticket.cancelled") {
        const event = TicketCancelledEventSchema.parse(rawMessage);

        const notification = await createNotification({
          userId: event.data.userId,
          type: "BOOKING_CANCELLED",
          title: "Booking cancelled",
          message: `Your booking for event ${event.data.eventId} has been cancelled.`,
          eventId: event.data.eventId,
          bookingId: event.data.bookingId,
          sourceEventId: event.eventId,
        });

        logger.info(
          {
            notificationId: notification.id,
            sourceEventId: event.eventId,
            userId: event.data.userId,
          },
          "Booking cancellation notification processed",
        );
      }
    },
  });

  isRunning = true;
  logger.info("Kafka consumer started");
}

export async function stopConsumer(): Promise<void> {
  if (!isRunning) return;

  await consumer.stop();
  await consumer.disconnect();

  isRunning = false;
  logger.info("Kafka consumer stopped");
}
