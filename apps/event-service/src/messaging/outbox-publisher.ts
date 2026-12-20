import { prisma } from "../config/database.js";
import { logger } from "../config/logger.js";
import { publishMessage } from "./producer.js";

const POLL_INTERVAL_MS = 2_000;
const BATCH_SIZE = 20;
const MAX_RETRY_DELAY_SECONDS = 300;

let interval: NodeJS.Timeout | undefined;
let activeRun: Promise<void> | undefined;

async function publishPendingMessages(): Promise<void> {
  const messages = await prisma.outboxMessage.findMany({
    where: {
      publishedAt: null,
      nextAttemptAt: {
        lte: new Date(),
      },
    },
    orderBy: {
      createdAt: "asc",
    },
    take: BATCH_SIZE,
  });

  for (const message of messages) {
    try {
      // Publish the stored payload to Kafka.
      await publishMessage(
        message.topic,
        message.messageKey,
        message.payload,
      );
    } catch (error) {
      const nextAttempts = message.attempts + 1;
      const delaySeconds = Math.min(
        2 ** nextAttempts,
        MAX_RETRY_DELAY_SECONDS,
      );

      try {
        await prisma.outboxMessage.update({
          where: { id: message.id },
          data: {
            attempts: { increment: 1 },
            lastError:
              error instanceof Error ? error.message : String(error),
            nextAttemptAt: new Date(
              Date.now() + delaySeconds * 1_000,
            ),
          },
        });
      } catch (updateError) {
        logger.error(
          { err: updateError, outboxMessageId: message.id },
          "Failed to update outbox message after publishing failure",
        );
      }

      logger.error(
        {
          err: error,
          outboxMessageId: message.id,
          topic: message.topic,
          nextAttemptInSeconds: delaySeconds,
        },
        "Failed to publish outbox message",
      );

      continue;
    }

    // Kafka accepted the message. Mark it as published.
    try {
      await prisma.outboxMessage.update({
        where: { id: message.id },
        data: {
          publishedAt: new Date(),
          attempts: { increment: 1 },
          lastError: null,
        },
      });

      logger.info(
        {
          outboxMessageId: message.id,
          topic: message.topic,
          messageKey: message.messageKey,
        },
        "Outbox message published successfully",
      );
    } catch (error) {
      logger.error(
        { err: error, outboxMessageId: message.id },
        "Kafka publish succeeded, but failed to mark outbox message as published",
      );
    }
  }
}

function triggerPublishing(): void {
  if (activeRun) {
    return;
  }

  activeRun = publishPendingMessages()
    .catch((error: unknown) => {
      logger.error({ err: error }, "Outbox polling failed");
    })
    .finally(() => {
      activeRun = undefined;
    });
}

export function startOutboxPublisher(): void {
  if (interval) {
    return;
  }

  logger.info("Outbox publisher started");

  triggerPublishing();

  interval = setInterval(triggerPublishing, POLL_INTERVAL_MS);
}

export async function stopOutboxPublisher(): Promise<void> {
  if (interval) {
    clearInterval(interval);
    interval = undefined;
  }

  // Wait for the current batch to finish before shutting down Kafka.
  await activeRun;

  logger.info("Outbox publisher stopped");
}