
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

import env from "./config/env.js";
import securityConfig from
  "./config/security.config.js";

import apiRoutes from "./routes/index.js";
import generationRoutes from
  "./routes/generation.routes.js";

import AppError from "./utils/AppError.js";

import errorHandler from
  "./middleware/error.middleware.js";

import notFound from
  "./middleware/notFound.middleware.js";

import {
  apiLimiter,
} from "./middleware/rateLimit.middleware.js";

const app = express();

app.disable("x-powered-by");

// Security-related HTTP headers.
app.use(helmet());

// HTTP request logging.
app.use(
  morgan(
    env.nodeEnv === "development"
      ? "dev"
      : "combined"
  )
);

// Cross-origin configuration.
app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        env.clientUrls.includes(origin)
      ) {
        return callback(null, true);
      }

      return callback(
        new AppError(
          "Origin is not allowed by CORS",
          403
        )
      );
    },

    methods: [
      "GET",
      "POST",
      "OPTIONS",
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "Idempotency-Key",
    ],

    exposedHeaders: [
      "Retry-After",
      "RateLimit",
      "RateLimit-Policy",
    ],

    credentials: false,

    maxAge: 600,
  })
);

// Global rate limiter.
// Health checks remain independent.
app.use("/api/v1", (req, res, next) => {
  if (
    req.method === "GET" &&
    req.path === "/health"
  ) {
    return next();
  }

  return apiLimiter(req, res, next);
});

// Parse JSON request bodies.
app.use(
  express.json({
    limit: securityConfig.jsonLimit,
  })
);

// Parse URL-encoded request bodies.
app.use(
  express.urlencoded({
    extended: false,
    limit: securityConfig.jsonLimit,
  })
);

// Root endpoint.
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to HeadshotAI API",
    version: "v1",
  });
});

// Register generation routes.
app.use(
  "/api/v1/generations",
  generationRoutes
);

// Register versioned API routes.
app.use("/api/v1", apiRoutes);

// Handle unknown routes.
app.use(notFound);

// Centralized error handling.
app.use(errorHandler);

export default app;
