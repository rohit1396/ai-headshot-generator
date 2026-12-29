
import { rateLimit } from "express-rate-limit";

import AppError from "../utils/AppError.js";

export function createRegistrationRateLimiter({
  limit = 5,
  windowMs = 15 * 60 * 1000,
} = {}) {
  return rateLimit({
    windowMs,
    limit,

    standardHeaders: "draft-7",
    legacyHeaders: false,

    // Count successful and failed requests.
    skipSuccessfulRequests: false,
    skipFailedRequests: false,

    handler: (req, res, next) => {
      return next(
        new AppError(
          "Too many registration attempts. Please try again later.",
          429
        )
      );
    },
  });
}

export const registrationRateLimiter =
  createRegistrationRateLimiter();
