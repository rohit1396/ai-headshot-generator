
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

  if (error instanceof multer.MulterError) {
    statusCode = 400;
    message = "Invalid file upload";

    if (error.code === "LIMIT_FILE_SIZE") {
      statusCode = 413;
      message = "Image exceeds the maximum allowed size";
    }

    if (error.code === "LIMIT_UNEXPECTED_FILE") {
      message = "Unexpected file or upload field";
    }
  } else if (error.isOperational) {
    statusCode = error.statusCode;
    message = error.message;
  } else if (error.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Invalid JSON request body";
  } else if (error.type === "entity.too.large") {
    statusCode = 413;
    message = "Request body is too large";
  }

  if (statusCode >= 500) {
    console.error(error);
  }

  return res.status(statusCode).json({
    success: false,
    message,

    ...(env.nodeEnv === "development" && {
      stack: error.stack,
    }),
  });
}
