import "dotenv/config";
import { z } from "zod";
import { validateEnv } from "@event-ticket-system/config";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3004),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  DATABASE_URL: z.string().url(),
  KAFKA_BROKERS: z.string().default("localhost:9092").transform((value) =>
    value.split(",").map((broker) => broker.trim()),
  ),
  KAFKA_GROUP_ID: z.string().default("booking-service"),
  EVENT_SERVICE_URL: z.string().url().default("http://localhost:3003"),
});

export const env = validateEnv(envSchema);