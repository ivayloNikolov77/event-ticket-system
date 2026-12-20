import express from "express";
import { pinoHttp } from "pino-http";
import { randomUUID } from "node:crypto";
import { logger } from "./config/logger.js";
import { bookingRoutes } from "./modules/bookings/booking.routes.js";
import { errorHandler } from "./middleware/error-handler.js";
import {
  register,
  metricsMiddleware,
} from "./config/metrics.js";

export const app = express();

app.use(
  pinoHttp({
    logger,
    genReqId: () => randomUUID(),
  }),
);

app.use(express.json());

app.use(metricsMiddleware);
app.get("/metrics", async (_req, res) => {
  res.set("Content-Type", register.contentType);
  res.end(await register.metrics());
});

app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "booking-service",
  });
});

app.use("/bookings", bookingRoutes);

app.use((_req, res) => {
  res.status(404).json({
    error: { message: "Route not found" },
  });
});

app.use(errorHandler);