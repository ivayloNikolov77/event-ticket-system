import type { Producer } from "kafkajs";
import { kafka } from "../config/kafka.js";
import { logger } from "../config/logger.js";

const producer: Producer = kafka.producer();

let isConnected = false;

export async function connectProducer(): Promise<void> {
  if (isConnected) return;

  await producer.connect();
  isConnected = true;

  logger.info("Kafka producer connected");
}

export async function publishRecommendation(
  userId: string,
  message: unknown,
): Promise<void> {
  if (!isConnected) {
    throw new Error("Kafka producer is not connected");
  }

  await producer.send({
    topic: "event.recommendation",
    messages: [
      {
        key: userId,
        value: JSON.stringify(message),
      },
    ],
  });

  logger.info({ userId }, "Event recommendation published");
}

export async function disconnectProducer(): Promise<void> {
  if (!isConnected) return;

  await producer.disconnect();
  isConnected = false;

  logger.info("Kafka producer disconnected");
}