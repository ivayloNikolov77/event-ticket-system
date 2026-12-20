import app from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";

const server = app.listen(env.PORT, () => {
  logger.info(
    { port: env.PORT },
    "API Gateway is running",
  );
});

function shutdown(signal: string) {
  logger.info({ signal }, "Shutting down API Gateway");

  server.close(() => {
    logger.info("API Gateway stopped");
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));