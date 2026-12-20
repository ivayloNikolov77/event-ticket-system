import { Router } from "express";
import {
  createEventController,
  getEventsController,
  getEventByIdController,
} from "./event.controller.js";
import { reserveTicketsController, releaseTicketsController } from "../reservations/reservation.controller.js";

const router = Router();

router.get("/", getEventsController);
router.get("/:id", getEventByIdController);
router.post("/", createEventController);
router.post("/:eventId/reservations", reserveTicketsController);
router.post("/:eventId/reservations/release", releaseTicketsController);

export default router;