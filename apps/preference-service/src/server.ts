
import app from "./app.js";
import { env } from "./config/env.js";
import {
  connectDatabase,
  disconnectDatabase,
} from "./config/database.js";
import { logger } from "./config/logger.js";
import {
  connectProducer,
  disconnectProducer,
} from "./messaging/producer.js";
import {
  startConsumer,
  stopConsumer,
} from "./messaging/consumer.js";

let server: ReturnType<typeof app.listen>;

async function startServer(): Promise<void> {
  try {
    await connectDatabase();
    await connectProducer();
    await startConsumer();

    server = app.listen(env.PORT, () => {
      logger.info(
        { port: env.PORT },
        "Preference Service is running",
      );
    });
  } catch (error) {
    logger.fatal({ err: error }, "Failed to start Preference Service");
    process.exit(1);
  }
}

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, "Shutting down Preference Service");

  if (server) {
    server.close(async () => {
      try {
        await stopConsumer();
        await disconnectProducer();
        await disconnectDatabase();
        process.exit(0);
      } catch (error) {
        logger.error({ err: error }, "Error during shutdown");
        process.exit(1);
      }
    });
  } else {
    await stopConsumer();
    await disconnectProducer();
    await disconnectDatabase();
    process.exit(0);
  }
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

void startServer();
