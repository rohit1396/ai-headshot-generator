
import { Router } from "express";

import {
  createGeneration,
} from "../controllers/generation.controller.js";

import {
  generationLimiter,
} from "../middleware/rateLimit.middleware.js";

const router = Router();

router.post(
  "/",
  generationLimiter,
  createGeneration
);

export default router;
