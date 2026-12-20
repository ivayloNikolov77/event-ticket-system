
import { prisma } from "../config/database.js";
import { logger } from "../config/logger.js";
import { publishMessage } from "./producer.js";
import {
  outboxPendingMessages,
  outboxPublishedTotal,
  outboxPublishFailuresTotal,
} from "../config/metrics.js";

const POLL_INTERVAL_MS = 2_000;
const BATCH_SIZE = 20;
const MAX_RETRY_DELAY_SECONDS = 300;

let interval: NodeJS.Timeout | undefined;
let activeRun: Promise<void> | undefined;

async function publishPendingMessages(): Promise<void> {
  const messages = await claimPendingMessages();
  await updateOutboxMetrics();

  for (const message of messages) {
    try {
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
        await prisma.outboxMessage.updateMany({
          where: {
            id: message.id,
            lockedAt: message.lockedAt,
            publishedAt: null,
          },
          data: {
            attempts: { increment: 1 },
            lastError:
              error instanceof Error ? error.message : String(error),
            nextAttemptAt: new Date(
              Date.now() + delaySeconds * 1_000,
            ),
            lockedAt: null,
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

    try {
      await prisma.outboxMessage.updateMany({
        where: {
          id: message.id,
          lockedAt: message.lockedAt,
          publishedAt: null,
        },
        data: {
          publishedAt: new Date(),
          lastError: null,
          lockedAt: null,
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
  if (activeRun) return;

  activeRun = publishPendingMessages()
    .catch((error: unknown) => {
      logger.error({ err: error }, "Outbox polling failed");
    })
    .finally(() => {
      activeRun = undefined;
    });
}

export function startOutboxPublisher(): void {
  if (interval) return;

  logger.info("Outbox publisher started");

  triggerPublishing();

  interval = setInterval(
    triggerPublishing,
    POLL_INTERVAL_MS,
  );
}

export async function stopOutboxPublisher(): Promise<void> {
  if (interval) {
    clearInterval(interval);
    interval = undefined;
  }

  await activeRun;

  logger.info("Outbox publisher stopped");
}

async function claimPendingMessages() {
  return prisma.$transaction(async (tx) => {
   const claimed = await tx.$queryRaw<Array<{ id: string }>>`
    WITH candidates AS (
      SELECT id
      FROM outbox_messages
      WHERE "publishedAt" IS NULL
        AND "nextAttemptAt" <= NOW()
        AND (
          "lockedAt" IS NULL
          OR "lockedAt" < NOW() - INTERVAL '5 minutes'
        )
      ORDER BY "createdAt" ASC
      LIMIT ${BATCH_SIZE}
      FOR UPDATE SKIP LOCKED
    )
    UPDATE outbox_messages AS messages
    SET "lockedAt" = NOW()
    FROM candidates
    WHERE messages.id = candidates.id
    RETURNING messages.id
  `;

    if (claimed.length === 0) {
      return [];
    }

    return tx.outboxMessage.findMany({
      where: {
        id: { in: claimed.map((message) => message.id) },
      },
      orderBy: { createdAt: "asc" },
    });
  });
}

async function updateOutboxMetrics(): Promise<void> {
  const pendingCount = await prisma.outboxMessage.count({
    where: {
      publishedAt: null,
    },
  });

  outboxPendingMessages.set(pendingCount);
}