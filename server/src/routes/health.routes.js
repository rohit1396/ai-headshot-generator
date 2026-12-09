
import { Router } from "express";

import {
  healthCheck,
  cloudinaryHealthCheck,
} from "../controllers/health.controller.js";

import devOnly from "../middleware/devOnly.middleware.js";

const router = Router();

router.get("/", healthCheck);

router.get(
  "/cloudinary",
  devOnly,
  cloudinaryHealthCheck
);

export default router;
