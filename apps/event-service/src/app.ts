import { randomUUID } from "node:crypto";
import express from "express";
import { pinoHttp } from "pino-http";

import { logger } from "./config/logger.js";
import { errorHandler } from "./middleware/error-handler.js";
import { notFoundHandler } from "./middleware/not-found.js";
import eventRoutes from "./modules/events/event.routes.js";
import {
  register,
  metricsMiddleware,
} from "./config/metrics.js";

const app = express();

// HTTP request logging
app.use(
  pinoHttp({
    logger,
    genReqId: () => randomUUID(),
  })
);

// Middleware
app.use(express.json());

app.use(metricsMiddleware);

app.get("/metrics", async (_req, res) => {
  res.set("Content-Type", register.contentType);
  res.end(await register.metrics());
});

// Health check
app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "event-service",
  });
});

app.use("/events", eventRoutes);

// 404 handler
app.use(notFoundHandler);

// Centralized error handler (must be last)
app.use(errorHandler);

export default app;