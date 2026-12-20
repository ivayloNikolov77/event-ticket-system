
import { createLogger } from "@event-ticket-system/logger";
import { env } from "./env.js";

export const logger = createLogger({
  level: env.LOG_LEVEL,
  pretty: env.NODE_ENV === "development",
});
