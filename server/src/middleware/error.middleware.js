
import multer from "multer";

import env from "../config/env.js";

export default function errorHandler(
  error,
  req,
  res,
  next
) {
  if (res.headersSent) {
    return next(error);
  }

  let statusCode = 500;

  let message = "Internal server error";

  let code = "INTERNAL_SERVER_ERROR";

  if (error instanceof multer.MulterError) {
    statusCode = 400;

    message = "Invalid file upload";

    code = "INVALID_FILE_UPLOAD";

    if (error.code === "LIMIT_FILE_SIZE") {
      statusCode = 413;

      message =
        "Image exceeds the maximum allowed size";

      code = "FILE_TOO_LARGE";
    }

    if (error.code === "LIMIT_UNEXPECTED_FILE") {
      message =
        "Unexpected file or upload field";

      code = "UNEXPECTED_FILE";
    }

  } else if (error.type === "entity.parse.failed") {
    statusCode = 400;

    message = "Invalid JSON request body";

    code = "INVALID_JSON";

  } else if (error.type === "entity.too.large") {
    statusCode = 413;

    message = "Request body is too large";

    code = "REQUEST_TOO_LARGE";

  } else if (error.isOperational) {
    const operationalStatus = error.statusCode;

    if (
      Number.isInteger(operationalStatus) &&
      operationalStatus >= 400 &&
      operationalStatus <= 599
    ) {
      statusCode = operationalStatus;
    }

    if (statusCode < 500) {
      message = error.message;
    } else if (
      error.code === "GENERATION_DISABLED"
    ) {
      message = "Image generation is disabled.";
    }

    const statusCodes = {
      400: "BAD_REQUEST",
      401: "UNAUTHORIZED",
      403: "FORBIDDEN",
      404: "NOT_FOUND",
      409: "CONFLICT",
      413: "PAYLOAD_TOO_LARGE",
      415: "UNSUPPORTED_MEDIA_TYPE",
      422: "VALIDATION_ERROR",
      429: "TOO_MANY_REQUESTS",
      502: "UPSTREAM_ERROR",
      503: "SERVICE_UNAVAILABLE",
      504: "GATEWAY_TIMEOUT",
    };

    code =
      typeof error.code === "string"
        ? error.code
        : statusCodes[statusCode] ||
          "INTERNAL_SERVER_ERROR";
  }

  // Avoid logging complete error objects,
  // which may contain provider credentials.
  if (statusCode >= 500) {
    console.error("API request failed", {
      name: error.name,
      code,
      statusCode,
      method: req.method,
    });
  }

  return res.status(statusCode).json({
    success: false,
    message,
    code,

    ...(env.nodeEnv === "development" && {
      stack: error.stack,
    }),
  });
}
