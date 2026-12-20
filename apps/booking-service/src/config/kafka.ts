import { Kafka } from "kafkajs";
import { env } from "./env.js";

export const kafka = new Kafka({
  clientId: "booking-service",
  brokers: env.KAFKA_BROKERS,
});