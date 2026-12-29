
import { Router } from "express";

import {
  register,
} from "../controllers/auth.controller.js";

import {
  validateRegistrationInput,
} from "../validators/auth.validator.js";

import {
  validateBody,
} from "../middleware/validate.middleware.js";

import {
  registrationRateLimiter,
} from "../middleware/authRateLimit.middleware.js";

import {
  registrationConcurrencyLimiter,
} from "../middleware/authConcurrency.middleware.js";

const router = Router();

router.post(
  "/register",
  registrationRateLimiter,
  validateBody(validateRegistrationInput),
  registrationConcurrencyLimiter,
  register
);

export default router;
