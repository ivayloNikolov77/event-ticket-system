import { redis } from "./redis.js";
import { logger } from "./logger.js";

const EVENT_LIST_CACHE_PREFIX = "events:list:";
const EVENT_LIST_CACHE_TTL_SECONDS = 60;

export async function getCachedEvents<T>(
  cacheKey: string,
): Promise<T | null> {
  try {
    const cached = await redis.get(cacheKey);

    if (!cached) {
      logger.debug({ cacheKey }, "Redis cache MISS");
      return null;
    }

    logger.debug({ cacheKey }, "Redis cache HIT");

    return JSON.parse(cached) as T;
  } catch (error) {
    logger.warn(
      { err: error, cacheKey },
      "Redis cache read failed",
    );

    return null;
  }
}

export async function cacheEvents(
  cacheKey: string,
  events: unknown,
): Promise<void> {
  try {
    await redis.set(cacheKey, JSON.stringify(events), {
      EX: EVENT_LIST_CACHE_TTL_SECONDS,
    });

    logger.debug({ cacheKey }, "Redis cache populated");
  } catch (error) {
    logger.warn(
      { err: error, cacheKey },
      "Redis cache write failed",
    );
  }
}

export async function invalidateEventListCache(): Promise<void> {
  try {
    const keys: string[] = [];

    for await (const batch of redis.scanIterator({
        MATCH: `${EVENT_LIST_CACHE_PREFIX}*`,
        COUNT: 100,
    })) {
        keys.push(...batch);
    }

    if (keys.length > 0) {
      await redis.del(keys);
    }

    logger.debug(
      { invalidatedKeys: keys.length },
      "Event list cache invalidated",
    );
  } catch (error) {
    logger.warn(
      { err: error },
      "Event list cache invalidation failed",
    );
  }
}

export function createEventListCacheKey(query: unknown): string {
  return `${EVENT_LIST_CACHE_PREFIX}${JSON.stringify(query)}`;
}