
import prisma from "../config/prisma.js";
import env from "../config/env.js";

import AppError from "../utils/AppError.js";

import {
  hashPassword,
  verifyPassword,
  needsPasswordRehash,
} from "./password.service.js";

import {
  validateRegistrationInput,
  validateLoginInput,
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
  passwordVerifier = verifyPassword,

  passwordRehashChecker = needsPasswordRehash,

  dummyPasswordHash =
    env.auth.dummyPasswordHash,

  now = () => new Date(),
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


  async function loginUser(input) {
    const {
      email,
      password,
    } = validateLoginInput(input);

    const invalidCredentials = () =>
      new AppError(
        "Invalid email or password",
        401
      );

    // Retrieve the minimum required credentials.
    const user = await db.user.findUnique({
      where: {
        email,
      },
      select: {
        id: true,
        passwordHash: true,
        status: true,
      },
    });

    // Perform password verification even when
    // the requested account does not exist.
    const hashToVerify =
      user?.passwordHash ?? dummyPasswordHash;

    const passwordMatches =
      await passwordVerifier(
        password,
        hashToVerify
      );

    // Keep authentication failures generic.
    if (
      !user ||
      !passwordMatches ||
      user.status !== "ACTIVE"
    ) {
      throw invalidCredentials();
    }

    const updateData = {
      lastLoginAt: now(),
    };

    // Upgrade the stored hash only after
    // successful credential verification.
    const shouldRehash =
      await passwordRehashChecker(
        user.passwordHash
      );

    if (shouldRehash) {
      updateData.passwordHash =
        await passwordHasher(password);
    }

    // Atomically check that the credentials
    // and account status have not changed.
    const updatedUsers =
      await db.user.updateManyAndReturn({
        where: {
          id: user.id,
          passwordHash: user.passwordHash,
          status: "ACTIVE",
        },

        data: updateData,

        select: publicUserSelect,
      });

    if (updatedUsers.length !== 1) {
      throw invalidCredentials();
    }

    return updatedUsers[0];
  }


  return Object.freeze({
    registerUser,
    loginUser,
  });
}

// Production service instance.
const authService = createAuthService();

export const registerUser =
  authService.registerUser;

export const loginUser =
  authService.loginUser;