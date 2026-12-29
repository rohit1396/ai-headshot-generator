
import { ZodError } from "zod";

import AppError from "../utils/AppError.js";

export function validateBody(validator) {
  return (req, res, next) => {
    try {
      req.validatedBody = validator(req.body);

      return next();
    } catch (error) {
      if (error instanceof ZodError) {
        const message =
          error.issues[0]?.message ||
          "Invalid request body";

        return next(
          new AppError(message, 400)
        );
      }

      return next(error);
    }
  };
}
