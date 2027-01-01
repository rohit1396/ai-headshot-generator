
import test from "node:test";
import assert from "node:assert/strict";

import {
  createAuthService,
} from "../../src/services/auth.service.js";

import {
  publicUserSelect,
} from "../../src/utils/user.select.js";

const loginInput = {
  email: "TEST@example.com",
  password: "A fictional secure passphrase",
};

const fixedDate = new Date(
  "2026-12-29T10:00:00.000Z"
);

const credentialUser = {
  id: "test-user-id",
  passwordHash: "stored-hash",
  status: "ACTIVE",
};

const publicUser = {
  id: "test-user-id",
  name: "Test User",
  email: "test@example.com",
  role: "USER",
  status: "ACTIVE",
  emailVerifiedAt: null,
  createdAt: fixedDate,
};

function createTestService({
  user = credentialUser,
  passwordMatches = true,
  shouldRehash = false,
  updatedUsers = [publicUser],
  lookupError,
} = {}) {
  const calls = {
    lookup: [],
    verify: [],
    rehashCheck: [],
    hash: [],
    update: [],
  };

  const service = createAuthService({
    db: {
      user: {
        findUnique: async (args) => {
          calls.lookup.push(args);

          if (lookupError) {
            throw lookupError;
          }

          return user;
        },

        updateManyAndReturn: async (args) => {
          calls.update.push(args);

          return updatedUsers;
        },
      },
    },

    passwordVerifier: async (
      password,
      hash
    ) => {
      calls.verify.push({
        password,
        hash,
      });

      return passwordMatches;
    },

    passwordHasher: async (password) => {
      calls.hash.push(password);

      return "upgraded-hash";
    },

    passwordRehashChecker: async (hash) => {
      calls.rehashCheck.push(hash);

      return shouldRehash;
    },

    dummyPasswordHash: "dummy-hash",

    now: () => fixedDate,
  });

  return {
    service,
    calls,
  };
}

function isInvalidCredentials(error) {
  return (
    error.statusCode === 401 &&
    error.message === "Invalid email or password"
  );
}

test("verifies valid credentials", async () => {
  const { service, calls } =
    createTestService();

  const result = await service.loginUser(
    loginInput
  );

  assert.deepEqual(result, publicUser);

  assert.equal(
    calls.lookup[0].where.email,
    "test@example.com"
  );

  assert.equal(
    calls.verify[0].hash,
    "stored-hash"
  );

  assert.equal(calls.hash.length, 0);
});

test("uses dummy hash for unknown accounts", async () => {
  const { service, calls } =
    createTestService({
      user: null,
      passwordMatches: false,
    });

  await assert.rejects(
    () => service.loginUser(loginInput),
    isInvalidCredentials
  );

  assert.equal(
    calls.verify[0].hash,
    "dummy-hash"
  );

  assert.equal(calls.update.length, 0);
});

test("rejects unknown account even if dummy verification matches", async () => {
  const { service, calls } =
    createTestService({
      user: null,
      passwordMatches: true,
    });

  await assert.rejects(
    () => service.loginUser(loginInput),
    isInvalidCredentials
  );

  assert.equal(calls.update.length, 0);
});

test("rejects incorrect passwords", async () => {
  const { service, calls } =
    createTestService({
      passwordMatches: false,
    });

  await assert.rejects(
    () => service.loginUser(loginInput),
    isInvalidCredentials
  );

  assert.equal(calls.update.length, 0);
  assert.equal(calls.hash.length, 0);
});

for (const status of [
  "SUSPENDED",
  "DISABLED",
]) {
  test(`rejects ${status} accounts`, async () => {
    const { service, calls } =
      createTestService({
        user: {
          ...credentialUser,
          status,
        },
      });

    await assert.rejects(
      () => service.loginUser(loginInput),
      isInvalidCredentials
    );

    assert.equal(calls.verify.length, 1);
    assert.equal(calls.update.length, 0);
  });
}

test("updates lastLoginAt conditionally", async () => {
  const { service, calls } =
    createTestService();

  await service.loginUser(loginInput);

  assert.deepEqual(
    calls.update[0].where,
    {
      id: credentialUser.id,
      passwordHash: "stored-hash",
      status: "ACTIVE",
    }
  );

  assert.deepEqual(
    calls.update[0].data,
    {
      lastLoginAt: fixedDate,
    }
  );

  assert.deepEqual(
    calls.update[0].select,
    publicUserSelect
  );
});

test("upgrades outdated password hashes", async () => {
  const { service, calls } =
    createTestService({
      shouldRehash: true,
    });

  await service.loginUser(loginInput);

  assert.deepEqual(
    calls.hash,
    [loginInput.password]
  );

  assert.equal(
    calls.update[0].data.passwordHash,
    "upgraded-hash"
  );
});

test("rejects concurrent credential changes", async () => {
  const { service, calls } =
    createTestService({
      shouldRehash: true,
      updatedUsers: [],
    });

  await assert.rejects(
    () => service.loginUser(loginInput),
    isInvalidCredentials
  );

  assert.equal(calls.update.length, 1);

  assert.equal(
    calls.update[0].where.passwordHash,
    "stored-hash"
  );
});

test("propagates unexpected database errors", async () => {
  const databaseError = new Error(
    "Database unavailable"
  );

  const { service, calls } =
    createTestService({
      lookupError: databaseError,
    });

  await assert.rejects(
    () => service.loginUser(loginInput),
    (error) => error === databaseError
  );

  assert.equal(calls.verify.length, 0);
});

test("returns only public user information", async () => {
  const { service } = createTestService();

  const result = await service.loginUser(
    loginInput
  );

  assert.equal(
    Object.hasOwn(result, "passwordHash"),
    false
  );

  assert.equal(
    Object.hasOwn(result, "password"),
    false
  );
});
