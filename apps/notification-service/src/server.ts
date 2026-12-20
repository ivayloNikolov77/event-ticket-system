import  app from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import {
  connectDatabase,
  disconnectDatabase,
} from "./config/database.js";
import { startConsumer, stopConsumer } from "./messaging/consumer.js";

async function startServer(): Promise<void> {
  try {
    await connectDatabase();
    await startConsumer();

    const server = app.listen(env.PORT, () => {
      logger.info(
        { port: env.PORT },
        "Notification Service is running",
      );
    });

    const shutdown = async (signal: string): Promise<void> => {
      logger.info({ signal }, "Shutting down Notification Service");

      server.close(async () => {
        try {
          await stopConsumer();
          await disconnectDatabase();
          process.exit(0);
        } catch (error) {
          logger.error({ err: error }, "Error during shutdown");
          process.exit(1);
        }
      });
    };

    process.on("SIGTERM", () => void shutdown("SIGTERM"));
    process.on("SIGINT", () => void shutdown("SIGINT"));
  } catch (error) {
    logger.fatal({ err: error }, "Failed to start Notification Service");
    process.exit(1);
  }
}

void startServer();