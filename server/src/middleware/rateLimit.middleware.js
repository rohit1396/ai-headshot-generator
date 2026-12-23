
import { rateLimit } from "express-rate-limit";

import securityConfig from
  "../config/security.config.js";

function createLimiter(config, code, message) {
  return rateLimit({
    windowMs: config.windowMs,

    limit: config.max,

    standardHeaders: "draft-7",

    legacyHeaders: false,

    handler: (req, res) => {
      const resetTime =
        req.rateLimit?.resetTime?.getTime();

      const retryAfterSeconds = resetTime
        ? Math.max(
            1,
            Math.ceil(
              (resetTime - Date.now()) / 1000
            )
          )
        : Math.ceil(config.windowMs / 1000);

      res.set(
        "Retry-After",
        String(retryAfterSeconds)
      );

      return res.status(429).json({
        success: false,
        code,
        message,
        retryAfterSeconds,
      });
    },
  });
}

export const apiLimiter = createLimiter(
  securityConfig.rateLimits.api,

  "API_RATE_LIMIT_EXCEEDED",

  "Too many requests. Try again later."
);

export const uploadLimiter = createLimiter(
  securityConfig.rateLimits.upload,

  "UPLOAD_LIMIT_EXCEEDED",

  "Upload limit exceeded. Try again later."
);

export const generationLimiter = createLimiter(
  securityConfig.rateLimits.generation,

  "GENERATION_LIMIT_EXCEEDED",

  "Generation limit exceeded. Try again later."
);
