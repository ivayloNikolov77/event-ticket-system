
import "dotenv/config";
import { z } from "zod";
import { validateEnv } from "@event-ticket-system/config";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3001),

  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),

  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),
  KAFKA_BROKERS: z
    .string()
    .default("localhost:9092")
    .transform((value) => value.split(",").map((broker) => broker.trim())),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url().default("redis://localhost:6379"),
});

export const env = validateEnv(envSchema);
