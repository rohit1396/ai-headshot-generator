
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

import {
  createTokenPair,
  hashRefreshToken,
} from "./token.service.js";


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

  tokenIssuer = createTokenPair,
  refreshTokenHasher = hashRefreshToken,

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
  
    // Verify a dummy hash for unknown accounts.
    const hashToVerify =
      user?.passwordHash ?? dummyPasswordHash;
  
    const passwordMatches =
      await passwordVerifier(
        password,
        hashToVerify
      );
  
    if (
      !user ||
      !passwordMatches ||
      user.status !== "ACTIVE"
    ) {
      throw invalidCredentials();
    }
  
    // Prepare any password hash upgrade before
    // opening the database transaction.
    const updateData = {};
  
    const shouldRehash =
      await passwordRehashChecker(
        user.passwordHash
      );
  
    if (shouldRehash) {
      updateData.passwordHash =
        await passwordHasher(password);
    }
  
    // Atomically update the user and create a session.
    return db.$transaction(async (tx) => {
      const loginAt = now();
  
      const updatedUsers =
        await tx.user.updateManyAndReturn({
          where: {
            id: user.id,
            passwordHash: user.passwordHash,
            status: "ACTIVE",
          },
  
          data: {
            ...updateData,
            lastLoginAt: loginAt,
          },
  
          select: publicUserSelect,
        });
  
      if (updatedUsers.length !== 1) {
        throw invalidCredentials();
      }
  
      const authenticatedUser = updatedUsers[0];
  
      const tokens = tokenIssuer(
        authenticatedUser.id,
        {
          issuedAt: loginAt,
        }
      );
  
      const tokenHash = refreshTokenHasher(
        tokens.refreshToken
      );
  
      await tx.refreshToken.create({
        data: {
          id: tokens.refreshTokenId,
  
          userId: authenticatedUser.id,
  
          tokenHash,
  
          familyId: tokens.familyId,
  
          expiresAt: tokens.refreshExpiresAt,
        },
      });
  
      return {
        user: authenticatedUser,
  
        accessToken: tokens.accessToken,
  
        refreshToken: tokens.refreshToken,
  
        accessExpiresInSeconds:
          tokens.accessExpiresInSeconds,
  
        refreshExpiresAt:
          tokens.refreshExpiresAt,
      };
    });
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