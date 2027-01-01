import { ZodError } from "zod";

import test from "node:test";
import assert from "node:assert/strict";
import {
  randomUUID,
  createHash,
} from "node:crypto";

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

const userId = randomUUID();

const credentialUser = {
  id: userId,
  passwordHash: "stored-hash",
  status: "ACTIVE",
};

const publicUser = {
  id: userId,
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
  tokenError,
  persistenceError,
} = {}) {
  const calls = {
    lookup: [],
    verify: [],
    rehashCheck: [],
    hash: [],
    update: [],

    transactions: 0,
    tokenIssue: [],
    refreshCreate: [],
  };

  // Mock JWT token pair.
  const tokens = {
    accessToken: "mock-access-token",
    refreshToken: "mock-refresh-token",

    refreshTokenId: randomUUID(),
    familyId: randomUUID(),

    accessExpiresInSeconds: 900,

    refreshExpiresAt: new Date(
      fixedDate.getTime() + 604800000
    ),
  };

  // Simulate the Prisma transaction client.
  const transactionClient = {
    user: {
      updateManyAndReturn: async (args) => {
        calls.update.push(args);

        return updatedUsers;
      },
    },

    refreshToken: {
      create: async (args) => {
        calls.refreshCreate.push(args);

        if (persistenceError) {
          throw persistenceError;
        }

        return args.data;
      },
    },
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
      },

      $transaction: async (callback) => {
        calls.transactions += 1;

        return callback(transactionClient);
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

    tokenIssuer: (id, options) => {
      calls.tokenIssue.push({
        id,
        options,
      });

      if (tokenError) {
        throw tokenError;
      }

      return tokens;
    },

    now: () => fixedDate,
  });

  return {
    service,
    calls,
    tokens,
  };
}

function isInvalidCredentials(error) {
  return (
    error.statusCode === 401 &&
    error.message === "Invalid email or password"
  );
}

// Helper to ensure failed authentication
// does not issue or attempt to store tokens.
function assertNoTokenIssuance(calls) {
  assert.equal(
    calls.tokenIssue.length,
    0
  );

  assert.equal(
    calls.refreshCreate.length,
    0
  );
}

/*
 * TEST 1
 * Verify valid credentials and returned tokens.
 */

test("verifies valid credentials", async () => {
  const {
    service,
    calls,
    tokens,
  } = createTestService();

  const result = await service.loginUser(
    loginInput
  );

  assert.deepEqual(
    result.user,
    publicUser
  );

  assert.equal(
    result.accessToken,
    tokens.accessToken
  );

  assert.equal(
    result.refreshToken,
    tokens.refreshToken
  );

  assert.equal(
    result.accessExpiresInSeconds,
    tokens.accessExpiresInSeconds
  );

  assert.deepEqual(
    result.refreshExpiresAt,
    tokens.refreshExpiresAt
  );

  assert.equal(
    calls.lookup[0].where.email,
    "test@example.com"
  );

  assert.equal(
    calls.verify[0].hash,
    "stored-hash"
  );

  assert.deepEqual(
    calls.rehashCheck,
    ["stored-hash"]
  );

  assert.equal(calls.hash.length, 0);

  assert.equal(calls.transactions, 1);

  assert.equal(
    calls.tokenIssue.length,
    1
  );
});

/*
 * TEST 2
 * Dummy password hash verification.
 */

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
  assert.equal(calls.transactions, 0);

  assertNoTokenIssuance(calls);
});

/*
 * TEST 3
 * Unknown account must always be rejected.
 */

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

  assert.equal(
    calls.verify[0].hash,
    "dummy-hash"
  );

  assert.equal(calls.update.length, 0);
  assert.equal(calls.transactions, 0);

  assertNoTokenIssuance(calls);
});

/*
 * TEST 4
 * Incorrect password rejection.
 */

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
  assert.equal(calls.transactions, 0);

  assertNoTokenIssuance(calls);
});

/*
 * TESTS 5 AND 6
 * Account status validation.
 */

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
    assert.equal(calls.transactions, 0);

    assertNoTokenIssuance(calls);
  });
}

/*
 * TEST 7
 * Conditional user update.
 */

test("updates lastLoginAt conditionally", async () => {
  const { service, calls } =
    createTestService();

  await service.loginUser(loginInput);

  assert.equal(calls.transactions, 1);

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

/*
 * TEST 8
 * Password rehashing.
 */

test("upgrades outdated password hashes", async () => {
  const { service, calls } =
    createTestService({
      shouldRehash: true,
    });

  await service.loginUser(loginInput);

  assert.deepEqual(
    calls.rehashCheck,
    ["stored-hash"]
  );

  assert.deepEqual(
    calls.hash,
    [loginInput.password]
  );

  assert.equal(
    calls.update[0].data.passwordHash,
    "upgraded-hash"
  );

  assert.equal(
    calls.update[0].where.passwordHash,
    "stored-hash"
  );

  assert.equal(
    calls.refreshCreate.length,
    1
  );
});

/*
 * TEST 9
 * Concurrent credential change protection.
 */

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

  assert.equal(calls.transactions, 1);
  assert.equal(calls.update.length, 1);

  assert.equal(
    calls.update[0].where.passwordHash,
    "stored-hash"
  );

  assert.equal(
    calls.update[0].data.passwordHash,
    "upgraded-hash"
  );

  assertNoTokenIssuance(calls);
});

/*
 * TEST 10
 * Unexpected database error handling.
 */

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
  assert.equal(calls.transactions, 0);

  assertNoTokenIssuance(calls);
});

/*
 * TEST 11
 * Safe public user serialization.
 */

test("returns only public user information in the user object", async () => {
  const { service } =
    createTestService();

  const result = await service.loginUser(
    loginInput
  );

  assert.deepEqual(
    result.user,
    publicUser
  );

  assert.equal(
    Object.hasOwn(
      result.user,
      "passwordHash"
    ),
    false
  );

  assert.equal(
    Object.hasOwn(
      result.user,
      "password"
    ),
    false
  );

  assert.equal(
    Object.hasOwn(
      result.user,
      "refreshTokens"
    ),
    false
  );
});

/*
 * TEST 12 — NEW
 * JWT issuance and hashed session persistence.
 */

test("issues tokens and stores only the refresh token hash", async () => {
  const {
    service,
    calls,
    tokens,
  } = createTestService();

  const result = await service.loginUser(
    loginInput
  );

  assert.deepEqual(
    calls.tokenIssue[0],
    {
      id: credentialUser.id,

      options: {
        issuedAt: fixedDate,
      },
    }
  );

  assert.equal(
    calls.refreshCreate.length,
    1
  );

  // Independently calculate the expected hash.
  const expectedHash = createHash("sha256")
    .update(tokens.refreshToken, "utf8")
    .digest("hex");

  const storedToken =
    calls.refreshCreate[0].data;

  assert.deepEqual(
    storedToken,
    {
      id: tokens.refreshTokenId,

      userId: credentialUser.id,

      tokenHash: expectedHash,

      familyId: tokens.familyId,

      expiresAt: tokens.refreshExpiresAt,
    }
  );

  assert.match(
    storedToken.tokenHash,
    /^[a-f0-9]{64}$/
  );

  assert.notEqual(
    storedToken.tokenHash,
    result.refreshToken
  );

  assert.equal(
    Object.hasOwn(
      storedToken,
      "refreshToken"
    ),
    false
  );
});

/*
 * TEST 13 — NEW
 * Token issuance failure.
 */

test("propagates token issuance failures", async () => {
  const tokenError = new Error(
    "Token issuance failed"
  );

  const { service, calls } =
    createTestService({
      tokenError,
    });

  await assert.rejects(
    () => service.loginUser(loginInput),

    (error) => error === tokenError
  );

  assert.equal(calls.transactions, 1);
  assert.equal(calls.update.length, 1);

  assert.equal(
    calls.tokenIssue.length,
    1
  );

  assert.equal(
    calls.refreshCreate.length,
    0
  );
});

/*
 * TEST 14 — NEW
 * Refresh token persistence failure.
 */

test("propagates refresh token persistence failures", async () => {
  const persistenceError = new Error(
    "Refresh token persistence failed"
  );

  const { service, calls } =
    createTestService({
      persistenceError,
    });

  await assert.rejects(
    () => service.loginUser(loginInput),

    (error) => error === persistenceError
  );

  assert.equal(calls.transactions, 1);

  assert.equal(
    calls.tokenIssue.length,
    1
  );

  assert.equal(
    calls.refreshCreate.length,
    1
  );
});

/*
 * TEST 15 — NEW
 * Invalid input must not reach the database.
 */

test("rejects malformed login input before database access", async () => {
  const { service, calls } =
    createTestService();

  await assert.rejects(
    () =>
      service.loginUser({
        email: "invalid-email",
        password: loginInput.password,
      }),

    (error) =>
      error instanceof ZodError &&
      error.issues.some(
        (issue) =>
          issue.path[0] === "email" &&
          issue.code === "invalid_format"
      )
  );

  assert.equal(calls.lookup.length, 0);
  assert.equal(calls.verify.length, 0);
  assert.equal(calls.transactions, 0);

  assertNoTokenIssuance(calls);
});