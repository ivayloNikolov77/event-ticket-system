
import { app } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import {
  connectDatabase,
  disconnectDatabase,
} from "./config/database.js";
import {
  connectProducer,
  disconnectProducer,
} from "./messaging/producer.js";
import {
  startOutboxPublisher,
  stopOutboxPublisher,
} from "./messaging/outbox-publisher.js";

const SHUTDOWN_TIMEOUT_MS = 15_000;

async function startServer(): Promise<void> {
  await connectDatabase();
  logger.info("PostgreSQL connected successfully");

  await connectProducer();

  startOutboxPublisher();

  const server = app.listen(env.PORT, () => {
    logger.info(
      `Booking Service running on port ${env.PORT} (${env.NODE_ENV})`,
    );
  });

  let isShuttingDown = false;

  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    logger.info({ signal }, "Graceful shutdown initiated");

    const timeout = setTimeout(() => {
      logger.error("Graceful shutdown timed out. Forcing termination.");
      server.closeAllConnections();
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);

    let shutdownFailed = false;

    try {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });
      logger.info("HTTP server closed");
    } catch (error) {
      shutdownFailed = true;
      logger.error({ err: error }, "Failed to close HTTP server");
    }

    const cleanupSteps: Array<[string, () => Promise<void>]> = [
      ["Outbox publisher", stopOutboxPublisher],
      ["Kafka producer", disconnectProducer],
      ["PostgreSQL", disconnectDatabase],
    ];

    for (const [name, cleanup] of cleanupSteps) {
      try {
        await cleanup();
        logger.info({ component: name }, "Shutdown completed");
      } catch (error) {
        shutdownFailed = true;
        logger.error(
          { err: error, component: name },
          "Failed to shut down component",
        );
      }
    }

    clearTimeout(timeout);

    if (shutdownFailed) {
      logger.error("Shutdown completed with errors");
      process.exitCode = 1;
    } else {
      logger.info("Booking Service shut down successfully");
      process.exitCode = 0;
    }
  };

  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));
}

startServer().catch(async (error: unknown) => {
  logger.fatal({ err: error }, "Booking Service startup failed");

  try {
    await disconnectProducer();
    await disconnectDatabase();
  } catch (cleanupError) {
    logger.error(
      { err: cleanupError },
      "Failed to clean up after startup failure",
    );
  }

  process.exitCode = 1;
});
