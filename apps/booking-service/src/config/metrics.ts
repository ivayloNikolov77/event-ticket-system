import {
  Registry,
  collectDefaultMetrics,
  Counter,
  Histogram,
  Gauge
} from "prom-client";

import type {
  Request,
  Response,
  NextFunction,
} from "express";

export const register = new Registry();

register.setDefaultLabels({
  service: "booking-service",
});

collectDefaultMetrics({ register });

export const httpRequestsTotal = new Counter({
  name: "http_requests_total",
  help: "Total number of HTTP requests",
  labelNames: ["method", "route", "status_code"] as const,
  registers: [register],
});

export const httpRequestDurationSeconds = new Histogram({
  name: "http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames: ["method", "route", "status_code"] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register],
});

export const outboxPendingMessages = new Gauge({
  name: "outbox_pending_messages",
  help: "Number of unpublished outbox messages",
  registers: [register],
});

export const outboxPublishedTotal = new Counter({
  name: "outbox_published_total",
  help: "Total number of successfully published outbox messages",
  labelNames: ["topic"] as const,
  registers: [register],
});

export const outboxPublishFailuresTotal = new Counter({
  name: "outbox_publish_failures_total",
  help: "Total number of failed outbox publishing attempts",
  labelNames: ["topic"] as const,
  registers: [register],
});

export function metricsMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const end = httpRequestDurationSeconds.startTimer();

  res.on("finish", () => {
    const route = `/${req.path.split("/")[1] || ""}`;

    const labels = {
      method: req.method,
      route,
      status_code: String(res.statusCode),
    };

    httpRequestsTotal.inc(labels);
    end(labels);
  });

  next();
}