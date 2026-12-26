
import { Router } from "express";

import {
  healthCheck,
  cloudinaryHealthCheck,
  getReadiness,
} from "../controllers/health.controller.js";

import devOnly from "../middleware/devOnly.middleware.js";

const router = Router();

// Application liveness check.
router.get("/", healthCheck);

// Database readiness check.
router.get("/ready", getReadiness);

// Development-only Cloudinary connectivity check.
router.get(
  "/cloudinary",
  devOnly,
  cloudinaryHealthCheck
);

export default router;
