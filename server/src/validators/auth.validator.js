
import { z } from "zod";

import {
  validateNewPassword,
} from "./password.validator.js";

export function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

const registerSchema = z.strictObject({
  name: z
    .string({
      error: "Name is required",
    })
    .trim()
    .min(2, "Name must contain at least 2 characters")
    .max(100, "Name must not exceed 100 characters"),

  email: z
    .string({
      error: "Email is required",
    })
    .transform(normalizeEmail)
    .pipe(
      z
        .email({
          error: "Please provide a valid email address",
        })
        .max(
          254,
          "Email must not exceed 254 characters"
        )
    ),

  password: z.string({
    error: "Password must be a string",
  }),
});

export function validateRegistrationInput(input) {
  const data = registerSchema.parse(input);

  // Reuse our existing password security policy.
  validateNewPassword(data.password);

  return data;
}


const loginSchema = z.strictObject({
  email: z
    .string({
      error: "Email is required",
    })
    .transform(normalizeEmail)
    .pipe(
      z
        .email({
          error: "Please provide a valid email address",
        })
        .max(
          254,
          "Email must not exceed 254 characters"
        )
    ),

  password: z
    .string({
      error: "Password must be a string",
    })
    .min(1, "Password is required")
    .refine(
      (password) =>
        Array.from(password).length <= 128,
      {
        message:
          "Password must not exceed 128 characters",
      }
    ),
});

export function validateLoginInput(input) {
  return loginSchema.parse(input);
}

