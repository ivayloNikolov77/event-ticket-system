import { Router } from "express";
import { createProxyMiddleware } from "http-proxy-middleware";
import { env } from "../config/env.js";
import { authenticate } from "../middleware/auth.middleware.js";

const router = Router();

// Public routes
router.use(
  "/events",
  createProxyMiddleware({
    target: env.EVENT_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: (path) => `/events${path}`,
    logger: console,
  }),
);

router.use(
  "/auth",
  createProxyMiddleware({
    target: env.AUTH_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: (path) => `/auth${path}`,
    logger: console,
  }),
);

// Protected routes
router.use(
  "/bookings",
  authenticate,
  createProxyMiddleware({
    target: env.BOOKING_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: (path) => `/bookings${path}`,
  }),
);

router.use(
  "/preferences",
  authenticate,
  createProxyMiddleware({
    target: env.PREFERENCE_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: (path) => `/preferences${path}`,
  }),
);

router.use(
  "/notifications",
  authenticate,
  createProxyMiddleware({
    target: env.NOTIFICATION_SERVICE_URL,
    changeOrigin: true,
    pathRewrite: (path) => `/notifications${path}`,
  }),
);

export default router;