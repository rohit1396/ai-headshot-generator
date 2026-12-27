
import AppError from "../utils/AppError.js";

import {
  passwordPolicy,
} from "../config/password.config.js";

/**
 * Validate password input without applying
 * new-password strength requirements.
 *
 * Used for both registration and login.
 */
export function validatePasswordInput(password) {
  if (typeof password !== "string") {
    throw new AppError(
      "Password must be a string",
      400
    );
  }

  if (password.length === 0) {
    throw new AppError(
      "Password is required",
      400
    );
  }

  const characterCount = Array.from(password).length;

  const byteLength = Buffer.byteLength(
    password,
    "utf8"
  );

  if (
    characterCount > passwordPolicy.maxLength ||
    byteLength > passwordPolicy.maxBytes
  ) {
    throw new AppError(
      `Password must not exceed ${passwordPolicy.maxLength} characters`,
      400
    );
  }
}

/**
 * Validate a newly created password.
 *
 * Used for registration, password changes
 * and password resets.
 */
export function validateNewPassword(password) {
  validatePasswordInput(password);

  const characterCount = Array.from(password).length;

  if (characterCount < passwordPolicy.minLength) {
    throw new AppError(
      `Password must contain at least ${passwordPolicy.minLength} characters`,
      400
    );
  }

  if (password.trim().length === 0) {
    throw new AppError(
      "Password cannot contain only whitespace",
      400
    );
  }
}
