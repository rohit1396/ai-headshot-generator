import env from "../config/env.js";
import AppError from "../utils/AppError.js";

export function requireAuthOrigin(
  req,
  res,
  next
) {
  const origin = req.get("Origin");

  // Allow local Postman and automated tests
  // without an Origin header.
  if (
    !origin &&
    env.nodeEnv !== "production"
  ) {
    return next();
  }

  if (
    !origin ||
    !env.clientUrls.includes(origin)
  ) {
    return next(
      new AppError(
        "Authentication origin is not allowed",
        403,
        "INVALID_AUTH_ORIGIN"
      )
    );
  }

  next();
}

export function requireJson(req, res, next) {
  if (!req.is("application/json")) {
    return next(
      new AppError(
        "Content-Type must be application/json",
        415,
        "UNSUPPORTED_CONTENT_TYPE"
      )
    );
  }

  next();
}

export function preventAuthCaching(
  req,
  res,
  next
) {
  res.set("Cache-Control", "no-store");

  next();
}