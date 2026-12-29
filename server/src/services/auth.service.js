
import prisma from "../config/prisma.js";

import AppError from "../utils/AppError.js";

import {
  hashPassword,
} from "./password.service.js";

import {
  validateRegistrationInput,
} from "../validators/auth.validator.js";

import {
  publicUserSelect,
} from "../utils/user.select.js";

/**
 * Create an authentication service.
 *
 * Dependency injection allows us to test
 * registration without a real database.
 */
export function createAuthService({
  db = prisma,
  passwordHasher = hashPassword,
} = {}) {
  async function registerUser(input) {
    // Protect the service even when it is called
    // outside an Express controller.
    const {
      name,
      email,
      password,
    } = validateRegistrationInput(input);

    // Check whether the account already exists.
    const existingUser = await db.user.findUnique({
      where: {
        email,
      },
      select: {
        id: true,
      },
    });

    if (existingUser) {
      throw new AppError(
        "An account with this email already exists",
        409
      );
    }

    // Hash the password before storing anything.
    const passwordHash = await passwordHasher(
      password
    );

    try {
      // Only permitted fields are written.
      // Role and status use Prisma defaults.
      const user = await db.user.create({
        data: {
          name,
          email,
          passwordHash,
        },
        select: publicUserSelect,
      });

      return user;
    } catch (error) {
      // Handle concurrent duplicate registrations.
      if (error?.code === "P2002") {
        // Confirm that this is an email conflict
        // rather than another unique constraint.
        const duplicate = await db.user.findUnique({
          where: {
            email,
          },
          select: {
            id: true,
          },
        });

        if (duplicate) {
          throw new AppError(
            "An account with this email already exists",
            409
          );
        }
      }

      // Unexpected database errors are handled
      // by centralized error middleware.
      throw error;
    }
  }

  return Object.freeze({
    registerUser,
  });
}

// Production service instance.
const authService = createAuthService();

export const registerUser =
  authService.registerUser;
