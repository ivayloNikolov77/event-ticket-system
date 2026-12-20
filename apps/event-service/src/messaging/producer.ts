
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

export async function publishMessage(
  topic: string,
  key: string,
  message: unknown,
): Promise<void> {
  if (!isConnected) {
    throw new Error("Kafka producer is not connected");
  }

  await producer.send({
    topic,
    messages: [
      {
        key,
        value: JSON.stringify(message),
      },
    ],
  });

  logger.info({ topic, key }, "Kafka message published");
}

export async function disconnectProducer(): Promise<void> {
  if (!isConnected) return;

  await producer.disconnect();
  isConnected = false;

  logger.info("Kafka producer disconnected");
}
