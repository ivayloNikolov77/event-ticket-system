import { EventCreatedEventSchema } from "@event-ticket-system/contracts";
import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../config/database.js";
import type {
  CreateEventInput,
  GetEventsQuery,
} from "./event.schema.js";
import {
  cacheEvents,
  createEventListCacheKey,
  getCachedEvents,
  invalidateEventListCache,
} from "../../config/redis-cache.js";

export async function createEvent(input: CreateEventInput) {
  const event = await prisma.$transaction(async (tx) => {
    // 1. Create the event in PostgreSQL
    const event = await tx.event.create({
      data: {
        title: input.title,
        description: input.description,
        category: input.category,
        location: input.location,
        startDate: new Date(input.startDate),
        endDate: input.endDate
          ? new Date(input.endDate)
          : undefined,
        price: input.price,
        totalTickets: input.totalTickets,
        availableTickets: input.totalTickets,
      },
    });

    // 2. Construct and validate the domain event
    const eventMessage = EventCreatedEventSchema.parse({
      eventType: "event.created",
      version: 1,
      occurredAt: new Date().toISOString(),
      data: {
        eventId: event.id,
        title: event.title,
        category: event.category,
        location: event.location,
        startDate: event.startDate.toISOString(),
        price: Number(event.price),
      },
    });

    // 3. Save the message in the outbox
    await tx.outboxMessage.create({
      data: {
        topic: "event.created",
        messageKey: event.id,
        payload: eventMessage as Prisma.InputJsonValue,
      },
    });

    return event;
  });

  // Transaction committed successfully
  await invalidateEventListCache();

  return event;
}

export async function findEventById(id: string) {
  return prisma.event.findUnique({
    where: { id },
  });
}

export async function findAllEvents(query: GetEventsQuery) {
  const cacheKey = createEventListCacheKey(query);

  // 1. Try Redis first
  const cached = await getCachedEvents<{
    events: Awaited<ReturnType<typeof prisma.event.findMany>>;
    total: number;
  }>(cacheKey);

  if (cached) {
    return cached;
  }

  const {
    page,
    limit,
    category,
    location,
    startDateFrom,
    startDateTo,
    minPrice,
    maxPrice,
  } = query;

  const where: Prisma.EventWhereInput = {
    ...(category && {
      category: {
        equals: category,
        mode: "insensitive",
      },
    }),

    ...(location && {
      location: {
        contains: location,
        mode: "insensitive",
      },
    }),

    ...((startDateFrom || startDateTo) && {
      startDate: {
        ...(startDateFrom && {
          gte: new Date(startDateFrom),
        }),
        ...(startDateTo && {
          lte: new Date(startDateTo),
        }),
      },
    }),

    ...((minPrice !== undefined || maxPrice !== undefined) && {
      price: {
        ...(minPrice !== undefined && {
          gte: minPrice,
        }),
        ...(maxPrice !== undefined && {
          lte: maxPrice,
        }),
      },
    }),
  };

  const skip = (page - 1) * limit;

  const [events, total] = await prisma.$transaction([
    prisma.event.findMany({
      where,
      skip,
      take: limit,
      orderBy: {
        createdAt: "desc",
      },
    }),

    prisma.event.count({ where }),
  ]);

  const result = {
    events,
    total,
  };

  // 2. Store the result in Redis
  await cacheEvents(cacheKey, result);

  return result;
}