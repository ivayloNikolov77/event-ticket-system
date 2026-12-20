
import express from "express";
import { pinoHttp } from "pino-http";
import { logger } from "./config/logger.js";
import authRoutes from "./routes/auth.routes.js";

const app = express();

app.use(express.json({ limit: "10kb" }));

app.use(pinoHttp({ logger }));

app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "auth-service",
  });
});

app.use("/auth", authRoutes);

app.use((_req, res) => {
  res.status(404).json({
    error: { message: "Route not found" },
  });
});

app.use(
  (
    error: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    logger.error({ err: error }, "Unhandled request error");

    res.status(500).json({
      error: { message: "Internal server error" },
    });
  },
);

export default app;
