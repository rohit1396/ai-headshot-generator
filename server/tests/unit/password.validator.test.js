
import test from "node:test";
import assert from "node:assert/strict";

import AppError from "../../src/utils/AppError.js";

import {
  validatePasswordInput,
  validateNewPassword,
} from "../../src/validators/password.validator.js";

test("accepts a valid long password", () => {
  assert.doesNotThrow(() => {
    validateNewPassword(
      "A long example passphrase"
    );
  });
});

test("rejects an undefined password", () => {
  assert.throws(
    () => validateNewPassword(undefined),
    AppError
  );
});

test("rejects a numeric password", () => {
  assert.throws(
    () => validateNewPassword(123456789),
    AppError
  );
});

test("rejects an empty password", () => {
  assert.throws(
    () => validateNewPassword(""),
    /Password is required/
  );
});

test("rejects a short new password", () => {
  assert.throws(
    () => validateNewPassword("short123"),
    /at least 15 characters/
  );
});

test("rejects passwords longer than 128 characters", () => {
  assert.throws(
    () => validateNewPassword("a".repeat(129)),
    /must not exceed 128 characters/
  );
});

test("accepts a password of exactly 15 characters", () => {
  assert.doesNotThrow(() => {
    validateNewPassword("a".repeat(15));
  });
});

test("accepts a password of exactly 128 characters", () => {
  assert.doesNotThrow(() => {
    validateNewPassword("a".repeat(128));
  });
});

test("rejects whitespace-only new passwords", () => {
  assert.throws(
    () => validateNewPassword(" ".repeat(20)),
    /only whitespace/
  );
});

test("accepts Unicode passwords", () => {
  assert.doesNotThrow(() => {
    validateNewPassword(
      "😀".repeat(15)
    );
  });
});

test("accepts a passphrase containing spaces", () => {
  assert.doesNotThrow(() => {
    validateNewPassword(
      "correct example horse battery"
    );
  });
});

test("login validation accepts legacy short passwords", () => {
  assert.doesNotThrow(() => {
    validatePasswordInput("old123");
  });
});

test("validation errors use HTTP status 400", () => {
  assert.throws(
    () => validateNewPassword("short"),
    (error) =>
      error instanceof AppError &&
      error.statusCode === 400 &&
      error.isOperational === true
  );
});
