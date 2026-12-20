import express from "express";
import { randomUUID } from "node:crypto";
import { pinoHttp } from "pino-http";

import { logger } from "./config/logger.js";
import proxyRoutes from "./routes/proxy.routes.js";
import {
  register,
  metricsMiddleware,
} from "./config/metrics.js";

const app = express();

app.use(
  pinoHttp({
    logger,
    genReqId: (req) =>
      req.headers["x-request-id"]?.toString() || randomUUID(),
  }),
);

app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "api-gateway",
  });
});

app.use(metricsMiddleware);

app.get("/metrics", async (_req, res) => {
  res.set("Content-Type", register.contentType);
  res.end(await register.metrics());
});

app.use(proxyRoutes);

app.use((_req, res) => {
  res.status(404).json({
    error: {
      message: "Route not found",
    },
  });
});

export default app;