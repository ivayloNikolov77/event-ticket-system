import "dotenv/config";
import { z } from "zod";
import { validateEnv } from "@event-ticket-system/config";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("debug"),

  EVENT_SERVICE_URL: z.string().url(),
  NOTIFICATION_SERVICE_URL: z.string().url(),
  BOOKING_SERVICE_URL: z.string().url(),
  PREFERENCE_SERVICE_URL: z.string().url(),
  AUTH_SERVICE_URL: z.string().url(),
});

export const env = validateEnv(envSchema);