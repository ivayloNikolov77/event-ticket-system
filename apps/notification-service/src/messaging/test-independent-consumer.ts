import { Kafka } from "kafkajs";
import { EventCreatedEventSchema } from "@event-ticket-system/contracts";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

const kafka = new Kafka({
  clientId: "analytics-service-test",
  brokers: env.KAFKA_BROKERS,
});

const consumer = kafka.consumer({
  groupId: "analytics-service-demo",
});

async function main(): Promise<void> {
  await consumer.connect();

  logger.info("Analytics consumer connected");

  await consumer.subscribe({
    topic: "event.created",
    fromBeginning: true,
  });

  process.once("SIGINT", async () => {
    logger.info("Stopping analytics consumer");
    await consumer.disconnect();
    process.exit(0);
  });

  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      if (!message.value) {
        return;
      }

      const rawMessage = JSON.parse(message.value.toString());
      const event = EventCreatedEventSchema.parse(rawMessage);

      logger.info(
        {
          topic,
          partition,
          offset: message.offset,
          eventId: event.data.eventId,
          title: event.data.title,
        },
        "Analytics service received event",
      );
    },
  });
}

main().catch(async (error) => {
  logger.error({ error }, "Analytics consumer failed");
  await consumer.disconnect();
  process.exitCode = 1;
});