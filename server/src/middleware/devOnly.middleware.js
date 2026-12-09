
import env from "../config/env.js";
import AppError from "../utils/AppError.js";

export default function devOnly(req, res, next) {
  if (!env.enableTestUploads) {
    return next(
      new AppError("Route not found", 404)
    );
  }

  next();
}
