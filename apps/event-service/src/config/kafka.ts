import { Kafka, Partitioners } from "kafkajs";
import { env } from "./env.js";

export const kafka = new Kafka({
  clientId: "event-service",
  brokers: env.KAFKA_BROKERS,
});

export const producer = kafka.producer({
  createPartitioner: Partitioners.DefaultPartitioner,
});