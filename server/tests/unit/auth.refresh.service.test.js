import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import {
  createRefreshService,
} from "../../src/services/refresh.service.js";

import {
  createTokenPair,
  hashRefreshToken,
  verifyRefreshToken,
} from "../../src/services/token.service.js";

function createFixture({
  missingRecord = false,

  revoked = false,

  revocationReason = null,

  status = "ACTIVE",

  retryFirstTransaction = false,

  claimCount = 1,

  tokenError = null,
} = {}) {
  const userId = randomUUID();

  const currentTime = new Date();

  const originalTokens = createTokenPair(
    userId,

    {
      issuedAt: new Date(
        currentTime.getTime() - 1000
      ),
    }
  );

  const user = {
    id: userId,

    name: "Refresh Test User",

    email: "refresh@example.com",

    role: "USER",

    status,
  };

  const existingToken = {
    id: originalTokens.refreshTokenId,

    userId,

    familyId: originalTokens.familyId,

    tokenHash: hashRefreshToken(
      originalTokens.refreshToken
    ),

    expiresAt:
      originalTokens.refreshExpiresAt,

    revokedAt: revoked
      ? currentTime
      : null,

    revocationReason,

    replacedByTokenId: null,
  };

  const calls = {
    transactions: [],
    lookups: [],
    updates: [],
    creates: [],
    links: [],
  };

  const transactionClient = {
    user: {
      findUnique: async () => user,
    },

    refreshToken: {
      findUnique: async (args) => {
        calls.lookups.push(args);

        return missingRecord
          ? null
          : existingToken;
      },

      updateMany: async (args) => {
        calls.updates.push(args);

        return {
          count: args.where.id
            ? claimCount
            : 1,
        };
      },

      create: async (args) => {
        calls.creates.push(args);

        return args.data;
      },

      update: async (args) => {
        calls.links.push(args);

        return args.data;
      },
    },
  };

  const db = {
    $transaction: async (
      callback,
      options
    ) => {
      calls.transactions.push(options);

      if (
        retryFirstTransaction &&
        calls.transactions.length === 1
      ) {
        const error = new Error(
          "Simulated serialization conflict"
        );

        error.code = "P2034";

        throw error;
      }

      return callback(transactionClient);
    },
  };

  const service = createRefreshService({
    db,

    now: () => currentTime,

    tokenIssuer: tokenError
      ? () => {
          throw tokenError;
        }
      : createTokenPair,
  });

  return {
    service,
    calls,
    originalTokens,
    existingToken,
  };
}

test("rotates a valid refresh token", async () => {
  const {
    service,
    calls,
    originalTokens,
    existingToken,
  } = createFixture();

  const result =
    await service.refreshSession(
      originalTokens.refreshToken
    );

  const replacementClaims =
    verifyRefreshToken(
      result.refreshToken
    );

  assert.notEqual(
    result.refreshToken,
    originalTokens.refreshToken
  );

  assert.equal(
    replacementClaims.sid,
    originalTokens.familyId
  );

  assert.deepEqual(
    calls.transactions[0],
    {
      isolationLevel: "Serializable",
    }
  );

  assert.deepEqual(
    calls.lookups[0].where,
    {
      tokenHash: existingToken.tokenHash,
    }
  );

  assert.equal(
    calls.updates[0].data.revocationReason,
    "ROTATED"
  );

  assert.equal(
    calls.updates[0].where.revokedAt,
    null
  );

  assert.equal(
    calls.creates[0].data.tokenHash,

    hashRefreshToken(
      result.refreshToken
    )
  );

  assert.equal(
    calls.creates[0].data.familyId,
    originalTokens.familyId
  );

  assert.deepEqual(
    calls.creates[0].data.expiresAt,
    existingToken.expiresAt
  );

  assert.equal(
    calls.links[0].data.replacedByTokenId,

    replacementClaims.jti
  );
});

test("rejects missing or malformed tokens before database access", async () => {
  const {
    service,
    calls,
  } = createFixture();

  for (const token of [
    undefined,
    "",
    "invalid-refresh-token",
  ]) {
    await assert.rejects(
      () => service.refreshSession(token),

      { statusCode: 401 }
    );
  }

  assert.equal(
    calls.transactions.length,
    0
  );
});

test("rejects an access token at the refresh endpoint service", async () => {
  const {
    service,
    calls,
    originalTokens,
  } = createFixture();

  await assert.rejects(
    () =>
      service.refreshSession(
        originalTokens.accessToken
      ),

    { statusCode: 401 }
  );

  assert.equal(
    calls.transactions.length,
    0
  );
});

test("rejects refresh tokens without a matching database record", async () => {
  const {
    service,
    calls,
    originalTokens,
  } = createFixture({
    missingRecord: true,
  });

  await assert.rejects(
    () =>
      service.refreshSession(
        originalTokens.refreshToken
      ),

    { statusCode: 401 }
  );

  assert.equal(calls.updates.length, 0);
  assert.equal(calls.creates.length, 0);
});

test("revokes the affected family when a rotated token is reused", async () => {
  const {
    service,
    calls,
    originalTokens,
    existingToken,
  } = createFixture({
    revoked: true,

    revocationReason: "ROTATED",
  });

  await assert.rejects(
    () =>
      service.refreshSession(
        originalTokens.refreshToken
      ),

    { statusCode: 401 }
  );

  assert.deepEqual(
    calls.updates[0].where,
    {
      userId: existingToken.userId,

      familyId: existingToken.familyId,

      revokedAt: null,
    }
  );

  assert.equal(
    calls.updates[0].data.revocationReason,
    "REUSE_DETECTED"
  );

  assert.equal(
    calls.creates.length,
    0
  );
});

test("rejects an already revoked session without issuing tokens", async () => {
  const {
    service,
    calls,
    originalTokens,
  } = createFixture({
    revoked: true,

    revocationReason: "LOGOUT",
  });

  await assert.rejects(
    () =>
      service.refreshSession(
        originalTokens.refreshToken
      ),

    { statusCode: 401 }
  );

  assert.equal(calls.updates.length, 0);
  assert.equal(calls.creates.length, 0);
});

test("revokes sessions belonging to inactive accounts", async () => {
  for (const status of [
    "SUSPENDED",
    "DISABLED",
  ]) {
    const {
      service,
      calls,
      originalTokens,
    } = createFixture({
      status,
    });

    await assert.rejects(
      () =>
        service.refreshSession(
          originalTokens.refreshToken
        ),

      { statusCode: 401 }
    );

    assert.equal(
      calls.updates[0].data.revocationReason,

      "ACCOUNT_DISABLED"
    );

    assert.equal(calls.creates.length, 0);
  }
});

test("retries a serialization conflict", async () => {
  const {
    service,
    calls,
    originalTokens,
  } = createFixture({
    retryFirstTransaction: true,
  });

  const result =
    await service.refreshSession(
      originalTokens.refreshToken
    );

  assert.ok(result.accessToken);

  assert.equal(
    calls.transactions.length,
    2
  );

  assert.equal(
    calls.creates.length,
    1
  );
});

test("stops retrying persistent rotation conflicts", async () => {
  const {
    service,
    calls,
    originalTokens,
  } = createFixture({
    claimCount: 0,
  });

  await assert.rejects(
    () =>
      service.refreshSession(
        originalTokens.refreshToken
      ),

    { statusCode: 503 }
  );

  assert.equal(
    calls.transactions.length,
    3
  );

  assert.equal(
    calls.creates.length,
    0
  );
});

test("propagates replacement token issuance failures", async () => {
  const tokenError = new Error(
    "Replacement issuance failed"
  );

  const {
    service,
    calls,
    originalTokens,
  } = createFixture({
    tokenError,
  });

  await assert.rejects(
    () =>
      service.refreshSession(
        originalTokens.refreshToken
      ),

    (error) => error === tokenError
  );

  assert.equal(
    calls.creates.length,
    0
  );

  assert.equal(
    calls.links.length,
    0
  );
});