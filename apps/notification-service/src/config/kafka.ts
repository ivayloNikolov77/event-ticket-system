import { Kafka } from "kafkajs";
import { env } from "./env.js";

export const kafka = new Kafka({
  clientId: "notification-service",
  brokers: env.KAFKA_BROKERS,
});