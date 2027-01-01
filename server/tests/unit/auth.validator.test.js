
import test from "node:test";
import assert from "node:assert/strict";

import { ZodError } from "zod";

import AppError from "../../src/utils/AppError.js";

import {
  validateRegistrationInput,
  normalizeEmail,
  validateLoginInput,
} from "../../src/validators/auth.validator.js";

const validInput = {
  name: "Test User",
  email: "test@example.com",
  password: "A fictional secure passphrase",
};

test("accepts valid registration input", () => {
  const result =
    validateRegistrationInput(validInput);

  assert.deepEqual(result, validInput);
});

test("normalizes email addresses", () => {
  assert.equal(
    normalizeEmail("  TEST@Example.COM  "),
    "test@example.com"
  );
});

test("trims the user's name", () => {
  const result = validateRegistrationInput({
    ...validInput,
    name: "  Test User  ",
  });

  assert.equal(result.name, "Test User");
});

test("preserves password whitespace", () => {
  const password =
    "  A fictional secure passphrase  ";

  const result = validateRegistrationInput({
    ...validInput,
    password,
  });

  assert.equal(result.password, password);
});

test("rejects invalid email addresses", () => {
  assert.throws(
    () =>
      validateRegistrationInput({
        ...validInput,
        email: "invalid-email",
      }),
    ZodError
  );
});

test("rejects missing email", () => {
  const { email: _email, ...input } = validInput;

  assert.throws(
    () => validateRegistrationInput(input),
    ZodError
  );
});

test("rejects missing name", () => {
  const { name: _name, ...input } = validInput;

  assert.throws(
    () => validateRegistrationInput(input),
    ZodError
  );
});

test("rejects missing password", () => {
  const { password: _password, ...input } = validInput;
  assert.throws(
    () => validateRegistrationInput(input),
    ZodError
  );
});

test("rejects a short name", () => {
  assert.throws(
    () =>
      validateRegistrationInput({
        ...validInput,
        name: "A",
      }),
    ZodError
  );
});

test("rejects an excessively long name", () => {
  assert.throws(
    () =>
      validateRegistrationInput({
        ...validInput,
        name: "a".repeat(101),
      }),
    ZodError
  );
});

test("rejects short passwords", () => {
  assert.throws(
    () =>
      validateRegistrationInput({
        ...validInput,
        password: "short123",
      }),
    AppError
  );
});

test("rejects non-string passwords", () => {
  assert.throws(
    () =>
      validateRegistrationInput({
        ...validInput,
        password: 123456,
      }),
    ZodError
  );
});

test("rejects client-supplied roles", () => {
  assert.throws(
    () =>
      validateRegistrationInput({
        ...validInput,
        role: "ADMIN",
      }),
    ZodError
  );
});

test("rejects client-supplied account status", () => {
  assert.throws(
    () =>
      validateRegistrationInput({
        ...validInput,
        status: "ACTIVE",
      }),
    ZodError
  );
});

test("rejects client-supplied password hashes", () => {
  assert.throws(
    () =>
      validateRegistrationInput({
        ...validInput,
        passwordHash: "fake-hash",
      }),
    ZodError
  );
});

test("rejects null request bodies", () => {
  assert.throws(
    () => validateRegistrationInput(null),
    ZodError
  );
});


const validLoginInput = {
  email: "test@example.com",
  password: "A fictional secure passphrase",
};

test("accepts valid login input", () => {
  assert.deepEqual(
    validateLoginInput(validLoginInput),
    validLoginInput
  );
});

test("normalizes login email", () => {
  const result = validateLoginInput({
    ...validLoginInput,
    email: "  TEST@Example.COM  ",
  });

  assert.equal(
    result.email,
    "test@example.com"
  );
});

test("preserves login password whitespace", () => {
  const password = "  fictional password  ";

  const result = validateLoginInput({
    ...validLoginInput,
    password,
  });

  assert.equal(result.password, password);
});

test("accepts legacy short passwords for verification", () => {
  const result = validateLoginInput({
    ...validLoginInput,
    password: "legacy",
  });

  assert.equal(result.password, "legacy");
});

test("rejects empty login passwords", () => {
  assert.throws(
    () => validateLoginInput({
      ...validLoginInput,
      password: "",
    }),
    ZodError
  );
});

test("rejects oversized login passwords", () => {
  assert.throws(
    () => validateLoginInput({
      ...validLoginInput,
      password: "a".repeat(129),
    }),
    ZodError
  );
});

test("rejects invalid login email", () => {
  assert.throws(
    () => validateLoginInput({
      ...validLoginInput,
      email: "invalid-email",
    }),
    ZodError
  );
});

test("rejects missing login password", () => {
  assert.throws(
    () => validateLoginInput({
      email: validLoginInput.email,
    }),
    ZodError
  );
});

test("rejects non-string login passwords", () => {
  assert.throws(
    () => validateLoginInput({
      ...validLoginInput,
      password: 123456,
    }),
    ZodError
  );
});

test("rejects unauthorized login fields", () => {
  assert.throws(
    () => validateLoginInput({
      ...validLoginInput,
      role: "ADMIN",
    }),
    ZodError
  );
});

