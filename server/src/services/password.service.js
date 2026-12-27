
import argon2 from "argon2";

import {
  argon2Options,
} from "../config/password.config.js";

import {
  validatePasswordInput,
  validateNewPassword,
} from "../validators/password.validator.js";

/**
 * Hash an already accepted password.
 *
 * Kept private so callers use the appropriate
 * public password service function.
 */
async function createPasswordHash(password) {
  return argon2.hash(password, argon2Options);
}

/**
 * Hash a new password for registration,
 * password reset or password change.
 */
export async function hashPassword(password) {
  validateNewPassword(password);

  return createPasswordHash(password);
}

/**
 * Verify a supplied password against
 * its stored Argon2id hash.
 */
export async function verifyPassword(
  password,
  passwordHash
) {
  validatePasswordInput(password);

  if (
    typeof passwordHash !== "string" ||
    !passwordHash.startsWith("$argon2id$")
  ) {
    throw new Error(
      "Invalid stored password hash"
    );
  }

  return argon2.verify(
    passwordHash,
    password
  );
}

/**
 * Determine whether an existing password hash
 * uses outdated security parameters.
 */
export function needsPasswordRehash(passwordHash) {
  if (
    typeof passwordHash !== "string" ||
    !passwordHash.startsWith("$argon2id$")
  ) {
    throw new Error(
      "Invalid stored password hash"
    );
  }

  return argon2.needsRehash(
    passwordHash,
    argon2Options
  );
}

/**
 * Verify an existing password and upgrade
 * its hash if security parameters changed.
 *
 * Does not write anything to the database.
 */
export async function verifyAndRehashPassword(
  password,
  passwordHash
) {
  const isValid = await verifyPassword(
    password,
    passwordHash
  );

  if (!isValid) {
    return {
      isValid: false,
      newHash: null,
    };
  }

  if (!needsPasswordRehash(passwordHash)) {
    return {
      isValid: true,
      newHash: null,
    };
  }

  const newHash = await createPasswordHash(
    password
  );

  return {
    isValid: true,
    newHash,
  };
}
