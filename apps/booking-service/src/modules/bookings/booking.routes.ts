import { Router } from "express";
import {
  createBookingController,
  cancelBookingController,
} from "./booking.controller.js";

export const bookingRoutes = Router();

bookingRoutes.post("/", createBookingController);
bookingRoutes.post("/:bookingId/cancel", cancelBookingController);