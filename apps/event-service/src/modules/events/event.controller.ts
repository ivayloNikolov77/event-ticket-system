import type { Request, Response, NextFunction } from "express";
import { createEventSchema, getEventsQuerySchema  } from "./event.schema.js";
import { createEvent,  findAllEvents, findEventById, } from "./event.repository.js";

export async function createEventController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = createEventSchema.parse(req.body);

    const event = await createEvent(input);

    res.status(201).json({
      data: event,
    });
  } catch (error) {
    next(error);
  }
}

export async function getEventsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = getEventsQuerySchema.parse(req.query);

    const { events, total } = await findAllEvents(query);

    res.status(200).json({
      data: events,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getEventByIdController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const event = await findEventById(req.params.id as string);

    if (!event) {
      res.status(404).json({
        error: {
          message: "Event not found",
        },
      });
      return;
    }

    res.status(200).json({
      data: event,
    });
  } catch (error) {
    next(error);
  }
}