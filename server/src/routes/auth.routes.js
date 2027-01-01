
import { Router } from "express";

import {
  register,
  login,
} from "../controllers/auth.controller.js";

import {
  validateRegistrationInput,
  validateLoginInput,
} from "../validators/auth.validator.js";

import {
  validateBody,
} from "../middleware/validate.middleware.js";

import {
  registrationRateLimiter,
  loginRateLimiter,
} from "../middleware/authRateLimit.middleware.js";

import {
  authConcurrencyLimiter,
} from "../middleware/authConcurrency.middleware.js";

import {
  requireAuthOrigin,
  requireJson,
  preventAuthCaching,
} from "../middleware/authRequest.middleware.js";

const router = Router();

router.post(
  "/register",
  registrationRateLimiter,
  validateBody(validateRegistrationInput),
  authConcurrencyLimiter,
  register
);

router.post(
  "/login",
  preventAuthCaching,
  loginRateLimiter,
  requireAuthOrigin,
  requireJson,
  validateBody(validateLoginInput),
  authConcurrencyLimiter,
  login
);

export default router;
