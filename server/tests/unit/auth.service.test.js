
import test from "node:test";
import assert from "node:assert/strict";

import {
  createAuthService,
} from "../../src/services/auth.service.js";

import {
  publicUserSelect,
} from "../../src/utils/user.select.js";

const validInput = {
  name: "Test User",
  email: "TEST@example.com",
  password: "A fictional secure passphrase",
};

const mockUser = {
  id: "test-user-id",
  name: "Test User",
  email: "test@example.com",
  role: "USER",
  status: "ACTIVE",
  emailVerifiedAt: null,
  createdAt: new Date(),
};

test("registers a user successfully", async () => {
  let createArguments;
  let hashedPassword;

  const db = {
    user: {
      findUnique: async () => null,

      create: async (args) => {
        createArguments = args;
        return mockUser;
      },
    },
  };

  const service = createAuthService({
    db,

    passwordHasher: async (password) => {
      hashedPassword = password;
      return "mock-password-hash";
    },
  });

  const result = await service.registerUser(
    validInput
  );

  assert.deepEqual(result, mockUser);

  assert.equal(
    hashedPassword,
    validInput.password
  );

  assert.deepEqual(
    createArguments.data,
    {
      name: "Test User",
      email: "test@example.com",
      passwordHash: "mock-password-hash",
    }
  );

  assert.deepEqual(
    createArguments.select,
    publicUserSelect
  );

  assert.equal(
    Object.hasOwn(createArguments.data, "password"),
    false
  );

  assert.equal(
    Object.hasOwn(createArguments.data, "role"),
    false
  );
});

test("rejects duplicate email before hashing", async () => {
  let hashCalled = false;

  const db = {
    user: {
      findUnique: async () => ({
        id: "existing-user",
      }),
    },
  };

  const service = createAuthService({
    db,

    passwordHasher: async () => {
      hashCalled = true;
      return "mock-hash";
    },
  });

  await assert.rejects(
    () => service.registerUser(validInput),

    (error) =>
      error.statusCode === 409 &&
      error.isOperational === true
  );

  assert.equal(hashCalled, false);
});

test("handles a concurrent duplicate email conflict", async () => {
  let lookupCount = 0;

  const db = {
    user: {
      findUnique: async () => {
        lookupCount += 1;

        return lookupCount === 1
          ? null
          : { id: "existing-user" };
      },

      create: async () => {
        const error = new Error(
          "Unique constraint violation"
        );

        error.code = "P2002";

        throw error;
      },
    },
  };

  const service = createAuthService({
    db,
    passwordHasher: async () => "mock-hash",
  });

  await assert.rejects(
    () => service.registerUser(validInput),

    (error) => error.statusCode === 409
  );

  assert.equal(lookupCount, 2);
});

test("does not misclassify unrelated unique constraint errors", async () => {
  const databaseError = new Error(
    "Unexpected unique constraint violation"
  );

  databaseError.code = "P2002";

  const db = {
    user: {
      findUnique: async () => null,

      create: async () => {
        throw databaseError;
      },
    },
  };

  const service = createAuthService({
    db,
    passwordHasher: async () => "mock-hash",
  });

  await assert.rejects(
    () => service.registerUser(validInput),
    (error) => error === databaseError
  );
});

test("does not create a user if password hashing fails", async () => {
  let createCalled = false;

  const db = {
    user: {
      findUnique: async () => null,

      create: async () => {
        createCalled = true;
      },
    },
  };

  const service = createAuthService({
    db,

    passwordHasher: async () => {
      throw new Error("Hashing failed");
    },
  });

  await assert.rejects(
    () => service.registerUser(validInput),
    /Hashing failed/
  );

  assert.equal(createCalled, false);
});

test("propagates unexpected database errors", async () => {
  const databaseError = new Error(
    "Database unavailable"
  );

  const db = {
    user: {
      findUnique: async () => {
        throw databaseError;
      },
    },
  };

  const service = createAuthService({
    db,
    passwordHasher: async () => "mock-hash",
  });

  await assert.rejects(
    () => service.registerUser(validInput),
    (error) => error === databaseError
  );
});

test("rejects invalid input before database access", async () => {
  let databaseCalled = false;

  const db = {
    user: {
      findUnique: async () => {
        databaseCalled = true;
      },
    },
  };

  const service = createAuthService({
    db,
    passwordHasher: async () => "mock-hash",
  });

  await assert.rejects(
    () =>
      service.registerUser({
        ...validInput,
        password: "short",
      }),

    (error) => error.statusCode === 400
  );

  assert.equal(databaseCalled, false);
});

test("public user selection excludes sensitive fields", () => {
  assert.equal(
    Object.hasOwn(publicUserSelect, "passwordHash"),
    false
  );

  assert.equal(
    Object.hasOwn(publicUserSelect, "password"),
    false
  );

  assert.equal(
    Object.hasOwn(publicUserSelect, "refreshTokens"),
    false
  );
});
