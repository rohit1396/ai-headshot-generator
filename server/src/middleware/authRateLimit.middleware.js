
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


export function createLoginRateLimiter({
  limit = 10,
  windowMs = 15 * 60 * 1000,
} = {}) {
  return rateLimit({
    windowMs,
    limit,

    standardHeaders: "draft-7",
    legacyHeaders: false,

    skipSuccessfulRequests: false,
    skipFailedRequests: false,

    handler: (req, res, next) => {
      return next(
        new AppError(
          "Too many login attempts. Please try again later.",
          429
        )
      );
    },
  });
}

export const refreshRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,

  limit: 20,

  standardHeaders: "draft-7",

  legacyHeaders: false,

  message: {
    success: false,

    code: "REFRESH_RATE_LIMITED",

    message:
      "Too many refresh attempts. Try again later.",
  },
});

export const logoutRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,

  limit: 20,

  standardHeaders: "draft-7",

  legacyHeaders: false,

  message: {
    success: false,

    code: "LOGOUT_RATE_LIMITED",

    message:
      "Too many logout attempts. Try again later.",
  },
});

export const registrationRateLimiter =
  createRegistrationRateLimiter();

  
export const loginRateLimiter =
  createLoginRateLimiter();


