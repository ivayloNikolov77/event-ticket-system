import express from "express";
import notificationRoutes from "./modules/notifications/notification.routes.js";
import {
  register,
  metricsMiddleware,
} from "./config/metrics.js";


const app = express();

app.use(express.json());

app.use(metricsMiddleware);
app.get("/metrics", async (_req, res) => {
  res.set("Content-Type", register.contentType);
  res.end(await register.metrics());
});

app.use("/notifications", notificationRoutes);
app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "notification-service",
  });
});

export default app;