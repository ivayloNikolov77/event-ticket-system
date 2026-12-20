
import app from "./app.js";
import { env } from "./config/env.js";
import {
  connectProducer,
  disconnectProducer,
} from "./messaging/producer.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import {
  startOutboxPublisher,
  stopOutboxPublisher,
} from "./messaging/outbox-publisher.js";
import { logger } from "./config/logger.js";
import {
  connectRedis,
  disconnectRedis,
} from "./config/redis.js";

async function startServer() {
  await connectDatabase();
  await connectRedis();
  await connectProducer();

  startOutboxPublisher();

  const server = app.listen(env.PORT, () => {
    logger.info(
      `Event Service running on port ${env.PORT} (${env.NODE_ENV})`,
    );
  });

  const SHUTDOWN_TIMEOUT_MS = 15_000;

    let isShuttingDown = false;

    const shutdown = async (signal: NodeJS.Signals) => {
    if (isShuttingDown) {
        logger.debug({ signal }, "Ignoring duplicate shutdown signal");
        return;
    }

    isShuttingDown = true;

    logger.info({ signal }, "Graceful shutdown initiated");

    // Force termination if graceful shutdown takes too long.
    const timeout = setTimeout(() => {
        logger.error(
        { timeoutMs: SHUTDOWN_TIMEOUT_MS },
        "Graceful shutdown timed out. Forcing termination.",
        );

        server.closeAllConnections();
        process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);

    let shutdownFailed = false;

    try {
        // 1. Stop accepting requests and wait for active requests.
        await new Promise<void>((resolve, reject) => {
        server.close((error) => {
            if (error) {
            reject(error);
            return;
            }

            resolve();
        });
        });

        logger.info("HTTP server closed");
    } catch (error) {
        shutdownFailed = true;
        logger.error({ err: error }, "Failed to close HTTP server");
    }

    // 2. Clean up infrastructure in dependency order.
    const cleanupSteps: Array<[string, () => Promise<void>]> = [
        ["Outbox publisher", stopOutboxPublisher],
        ["Kafka producer", disconnectProducer],
        ["Redis", disconnectRedis],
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
        logger.info("Event Service shut down successfully");
        process.exitCode = 0;
    }
    };

    process.once("SIGINT", () => {
    void shutdown("SIGINT");
    });

    process.once("SIGTERM", () => {
    void shutdown("SIGTERM");
    });
}

startServer().catch((error) => {
  logger.fatal({ err: error }, "Failed to start Event Service");
  process.exit(1);
});
