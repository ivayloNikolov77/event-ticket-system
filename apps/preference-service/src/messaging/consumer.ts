
import { randomUUID } from "node:crypto";
import {
  EventCreatedEventSchema,
  EventRecommendationEventSchema,
} from "@event-ticket-system/contracts";
import { kafka } from "../config/kafka.js";
import { logger } from "../config/logger.js";
import { findUsersMatchingEvent } from "../modules/preferences/preference.repository.js";
import { publishRecommendation } from "./producer.js";

const consumer = kafka.consumer({ groupId: "preference-service" });
let isRunning = false;

export async function startConsumer(): Promise<void> {
  await consumer.connect();

  await consumer.subscribe({
    topic: "event.created",
    fromBeginning: false,
  });

  await consumer.run({
    eachMessage: async ({ message, partition }) => {
      if (!message.value) {
        logger.warn({ partition }, "Received empty event message");
        return;
      }

      const rawMessage: unknown = JSON.parse(message.value.toString());
      const event = EventCreatedEventSchema.parse(rawMessage);

      const matchingUsers = await findUsersMatchingEvent(
        event.data.category,
        event.data.location,
      );

      logger.info(
        {
          eventId: event.data.eventId,
          matchingUsers: matchingUsers.length,
        },
        "Event preference matching completed",
      );

      for (const userId of matchingUsers) {
        const recommendation = EventRecommendationEventSchema.parse({
          eventType: "event.recommendation",
          version: 1,
          eventId: randomUUID(),
          occurredAt: new Date().toISOString(),
          data: {
            userId,
            ...event.data,
          },
        });

        await publishRecommendation(userId, recommendation);
      }
    },
  });

  isRunning = true;
  logger.info("Preference Service Kafka consumer started");
}

export async function stopConsumer(): Promise<void> {
  if (!isRunning) return;

  await consumer.stop();
  await consumer.disconnect();

  isRunning = false;
  logger.info("Preference Service Kafka consumer stopped");
}
