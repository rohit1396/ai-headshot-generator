import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import {
  createLogoutService,
} from "../../src/services/logout.service.js";

import {
  createTokenPair,
  hashRefreshToken,
} from "../../src/services/token.service.js";

function createFixture({
  missingRecord = false,

  mismatchedRecord = false,

  revocationReason = null,

  status = "ACTIVE",

  conflicts = 0,

  databaseError = null,
} = {}) {
  const userId = randomUUID();

  const currentTime = new Date();

  const tokens = createTokenPair(
    userId,

    {
      issuedAt: new Date(
        currentTime.getTime() - 1000
      ),
    }
  );

  const token = {
    id: mismatchedRecord
      ? randomUUID()
      : tokens.refreshTokenId,

    userId,

    familyId: tokens.familyId,

    expiresAt: tokens.refreshExpiresAt,

    revokedAt: revocationReason
      ? currentTime
      : null,

    revocationReason,
  };

  const calls = {
    transactions: [],

    lookups: [],

    userLookups: [],

    updates: [],
  };

  const transactionClient = {
    user: {
      findUnique: async (args) => {
        calls.userLookups.push(args);

        return {
          id: userId,
          status,
        };
      },
    },

    refreshToken: {
      findUnique: async (args) => {
        calls.lookups.push(args);

        return missingRecord
          ? null
          : token;
      },

      updateMany: async (args) => {
        calls.updates.push(args);

        if (databaseError) {
          throw databaseError;
        }

        return {
          count: 1,
        };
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
        calls.transactions.length <=
        conflicts
      ) {
        const error = new Error(
          "Serialization conflict"
        );

        error.code = "P2034";

        throw error;
      }

      return callback(transactionClient);
    },
  };

  const service = createLogoutService({
    db,

    now: () => currentTime,
  });

  return {
    service,

    tokens,

    token,

    calls,

    currentTime,
  };
}

test("revokes the current session family", async () => {
  const {
    service,
    tokens,
    token,
    calls,
    currentTime,
  } = createFixture();

  await service.logoutSession(
    tokens.refreshToken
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
      tokenHash: hashRefreshToken(
        tokens.refreshToken
      ),
    }
  );

  assert.deepEqual(
    calls.updates[0],

    {
      where: {
        userId: token.userId,

        familyId: token.familyId,

        revokedAt: null,

        expiresAt: {
          gt: currentTime,
        },
      },

      data: {
        revokedAt: currentTime,

        revocationReason: "LOGOUT",
      },
    }
  );
});

test("treats missing and invalid logout tokens as a no-op", async () => {
  const {
    service,
    calls,
  } = createFixture();

  for (const token of [
    undefined,
    "",
    "invalid-token",
  ]) {
    await service.logoutSession(token);
  }

  assert.equal(
    calls.transactions.length,
    0
  );
});

test("does not revoke sessions for missing or mismatched database records", async () => {
  for (const options of [
    { missingRecord: true },

    { mismatchedRecord: true },
  ]) {
    const {
      service,
      tokens,
      calls,
    } = createFixture(options);

    await service.logoutSession(
      tokens.refreshToken
    );

    assert.equal(
      calls.updates.length,
      0
    );
  }
});

test("allows a rotated token to revoke its own session family", async () => {
  const {
    service,
    tokens,
    token,
    calls,
  } = createFixture({
    revocationReason: "ROTATED",
  });

  await service.logoutSession(
    tokens.refreshToken
  );

  assert.equal(
    calls.updates[0].where.familyId,

    token.familyId
  );

  assert.equal(
    calls.updates[0].data.revocationReason,

    "LOGOUT"
  );
});

test("treats an already logged-out session as a no-op", async () => {
  const {
    service,
    tokens,
    calls,
  } = createFixture({
    revocationReason: "LOGOUT",
  });

  await service.logoutSession(
    tokens.refreshToken
  );

  assert.equal(
    calls.updates.length,
    0
  );
});

test("revokes all sessions belonging to the authenticated user", async () => {
  const {
    service,
    tokens,
    token,
    calls,
    currentTime,
  } = createFixture();

  await service.logoutAllSessions(
    tokens.refreshToken
  );

  assert.equal(
    calls.userLookups[0].where.id,

    token.userId
  );

  assert.deepEqual(
    calls.updates[0],

    {
      where: {
        userId: token.userId,

        revokedAt: null,

        expiresAt: {
          gt: currentTime,
        },
      },

      data: {
        revokedAt: currentTime,

        revocationReason: "LOGOUT",
      },
    }
  );

  assert.equal(
    Object.hasOwn(
      calls.updates[0].where,
      "familyId"
    ),

    false
  );
});

test("requires a valid refresh token for account-wide logout", async () => {
  const {
    service,
    tokens,
    calls,
  } = createFixture();

  for (const token of [
    undefined,
    "invalid-token",
    tokens.accessToken,
  ]) {
    await assert.rejects(
      () =>
        service.logoutAllSessions(token),

      { statusCode: 401 }
    );
  }

  assert.equal(
    calls.transactions.length,
    0
  );
});

test("rejects rotated and revoked tokens for account-wide logout", async () => {
  for (const revocationReason of [
    "ROTATED",
    "LOGOUT",
    "REUSE_DETECTED",
  ]) {
    const {
      service,
      tokens,
      calls,
    } = createFixture({
      revocationReason,
    });

    await assert.rejects(
      () =>
        service.logoutAllSessions(
          tokens.refreshToken
        ),

      { statusCode: 401 }
    );

    assert.equal(
      calls.updates.length,
      0
    );
  }
});

test("rejects account-wide logout for inactive users", async () => {
  for (const status of [
    "SUSPENDED",
    "DISABLED",
  ]) {
    const {
      service,
      tokens,
      calls,
    } = createFixture({
      status,
    });

    await assert.rejects(
      () =>
        service.logoutAllSessions(
          tokens.refreshToken
        ),

      { statusCode: 401 }
    );

    assert.equal(
      calls.updates.length,
      0
    );
  }
});

test("retries a database serialization conflict", async () => {
  const {
    service,
    tokens,
    calls,
  } = createFixture({
    conflicts: 1,
  });

  await service.logoutSession(
    tokens.refreshToken
  );

  assert.equal(
    calls.transactions.length,
    2
  );

  assert.equal(
    calls.updates.length,
    1
  );
});

test("limits serialization conflict retries", async () => {
  const {
    service,
    tokens,
    calls,
  } = createFixture({
    conflicts: 3,
  });

  await assert.rejects(
    () =>
      service.logoutSession(
        tokens.refreshToken
      ),

    { statusCode: 503 }
  );

  assert.equal(
    calls.transactions.length,
    3
  );

  assert.equal(
    calls.updates.length,
    0
  );
});

test("propagates unexpected database failures", async () => {
  const databaseError = new Error(
    "Database unavailable"
  );

  const {
    service,
    tokens,
    calls,
  } = createFixture({
    databaseError,
  });

  await assert.rejects(
    () =>
      service.logoutSession(
        tokens.refreshToken
      ),

    (error) => error === databaseError
  );

  assert.equal(
    calls.transactions.length,
    1
  );
});