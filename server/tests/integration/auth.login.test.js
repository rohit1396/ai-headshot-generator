import {
  test,
  before,
  after,
} from "node:test";

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import request from "supertest";
import argon2 from "argon2";

import app from "../../src/app.js";
import prisma from "../../src/config/prisma.js";
import jwtConfig from "../../src/config/jwt.config.js";

import {
  hashPassword,
  verifyPassword,
} from "../../src/services/password.service.js";

import {
  createAuthService,
} from "../../src/services/auth.service.js";

import {
  verifyAccessToken,
  verifyRefreshToken,
  hashRefreshToken,
} from "../../src/services/token.service.js";

const testEmail =
  `login-${randomUUID()}@example.com`;

const password =
  "A fictional integration test password";

let safeTestDatabase = false;
let userId;
let failedLoginResponse;

const testUserIds = [];

// Create isolated test accounts.
async function createTestUser({
  email = `login-${randomUUID()}@example.com`,
  passwordHash,
} = {}) {
  assert.equal(safeTestDatabase, true);

  const user = await prisma.user.create({
    data: {
      name: "Login Integration Test",
      email,

      passwordHash:
        passwordHash ??
        await hashPassword(password),
    },
  });

  testUserIds.push(user.id);

  return user;
}

async function countSessions(id) {
  return prisma.refreshToken.count({
    where: {
      userId: id,
    },
  });
}

async function getUser(id) {
  return prisma.user.findUniqueOrThrow({
    where: {
      id,
    },
  });
}

before(async () => {
  await prisma.$connect();

  const result = await prisma.$queryRaw`
    SELECT current_database() AS database
  `;

  assert.equal(
    result[0].database,
    "headshot_ai_test",
    "Login tests must use the test database"
  );

  safeTestDatabase = true;

  const user = await createTestUser({
    email: testEmail,
  });

  userId = user.id;
});

after(async () => {
  try {
    if (
      safeTestDatabase &&
      testUserIds.length > 0
    ) {
      // Remove session records before deleting users.
      await prisma.refreshToken.deleteMany({
        where: {
          userId: {
            in: testUserIds,
          },
        },
      });

      await prisma.user.deleteMany({
        where: {
          id: {
            in: testUserIds,
          },
        },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
});

function login(body) {
  return request(app)
    .post("/api/v1/auth/login")
    .send(body);
}

/*
 * STEP 30
 * Login, JWT issuance, cookie configuration,
 * and RefreshToken persistence.
 */

test("logs in and securely issues access and refresh tokens", async () => {
  const sessionsBefore =
    await countSessions(userId);

  const response = await login({
    email: `  ${testEmail.toUpperCase()}  `,
    password,
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);

  const { data } = response.body;
  const { user } = data;

  assert.equal(user.id, userId);
  assert.equal(user.email, testEmail);
  assert.equal(user.role, "USER");

  assert.equal(
    Object.hasOwn(user, "passwordHash"),
    false
  );

  assert.equal(
    Object.hasOwn(user, "password"),
    false
  );

  // Verify JSON response.
  assert.equal(
    typeof data.accessToken,
    "string"
  );

  assert.equal(
    data.tokenType,
    "Bearer"
  );

  assert.equal(
    data.expiresIn,
    jwtConfig.accessTtlSeconds
  );

  assert.equal(
    Object.hasOwn(data, "refreshToken"),
    false
  );

  assert.equal(
    response.headers["cache-control"],
    "no-store"
  );

  // Verify access token claims.
  const accessPayload = verifyAccessToken(
    data.accessToken
  );

  assert.equal(
    accessPayload.sub,
    userId
  );

  assert.equal(
    accessPayload.type,
    "access"
  );

  // Locate the refresh token cookie.
  const cookies =
    response.headers["set-cookie"] ?? [];

  const refreshCookie = cookies.find(
    (cookie) =>
      cookie.startsWith(
        `${jwtConfig.refreshCookieName}=`
      )
  );

  assert.ok(
    refreshCookie,
    "Refresh token cookie should be present"
  );

  assert.match(refreshCookie, /HttpOnly/i);

  assert.match(refreshCookie, /SameSite=Lax/i);

  assert.match(
    refreshCookie,
    /Path=\/api\/v1\/auth/i
  );

  assert.match(refreshCookie, /Expires=/i);

  // Secure must match environment configuration.
  assert.equal(
    /;\s*Secure(?:;|$)/i.test(refreshCookie),
    jwtConfig.cookieSecure
  );

  const cookieValue = refreshCookie
    .split(";")[0]
    .slice(
      jwtConfig.refreshCookieName.length + 1
    );

  const refreshToken =
    decodeURIComponent(cookieValue);

  // Verify refresh token claims.
  const refreshPayload = verifyRefreshToken(
    refreshToken
  );

  assert.equal(
    refreshPayload.sub,
    userId
  );

  assert.equal(
    refreshPayload.type,
    "refresh"
  );

  assert.equal(
    refreshPayload.sid,
    accessPayload.sid
  );

  assert.notEqual(
    refreshPayload.jti,
    accessPayload.jti
  );

  // Verify the actual database record.
  const storedToken =
    await prisma.refreshToken.findUnique({
      where: {
        id: refreshPayload.jti,
      },
    });

  assert.ok(storedToken);

  assert.equal(
    storedToken.userId,
    userId
  );

  assert.equal(
    storedToken.familyId,
    refreshPayload.sid
  );

  assert.equal(
    storedToken.tokenHash,
    hashRefreshToken(refreshToken)
  );

  assert.notEqual(
    storedToken.tokenHash,
    refreshToken
  );

  assert.match(
    storedToken.tokenHash,
    /^[a-f0-9]{64}$/
  );

  assert.equal(
    storedToken.expiresAt.getTime(),
    refreshPayload.exp * 1000
  );

  assert.equal(
    storedToken.revokedAt,
    null
  );

  assert.equal(
    await countSessions(userId),
    sessionsBefore + 1
  );

  const storedUser = await getUser(userId);

  assert.ok(storedUser.lastLoginAt);
});

test("rejects incorrect passwords without updating lastLoginAt or creating sessions", async () => {
  const beforeLogin =
    await getUser(userId);

  const sessionsBefore =
    await countSessions(userId);

  const response = await login({
    email: testEmail,
    password: "incorrect password",
  });

  assert.equal(response.status, 401);

  assert.equal(
    response.body.message,
    "Invalid email or password"
  );

  failedLoginResponse = response.body;

  const afterLogin =
    await getUser(userId);

  assert.deepEqual(
    afterLogin.lastLoginAt,
    beforeLogin.lastLoginAt
  );

  assert.equal(
    await countSessions(userId),
    sessionsBefore
  );

  assert.equal(
    (response.headers["set-cookie"] ?? []).length,
    0
  );
});

test("returns the same failure for unknown emails", async () => {
  const response = await login({
    email: `unknown-${randomUUID()}@example.com`,
    password,
  });

  assert.equal(response.status, 401);

  assert.equal(
    response.body.message,
    failedLoginResponse.message
  );

  assert.equal(
    response.body.success,
    failedLoginResponse.success
  );

  assert.equal(
    (response.headers["set-cookie"] ?? []).length,
    0
  );
});

test("rejects suspended and disabled accounts", async () => {
  const sessionsBefore =
    await countSessions(userId);

  try {
    for (const status of [
      "SUSPENDED",
      "DISABLED",
    ]) {
      await prisma.user.update({
        where: {
          id: userId,
        },
        data: {
          status,
        },
      });

      const response = await login({
        email: testEmail,
        password,
      });

      assert.equal(response.status, 401);

      assert.equal(
        response.body.message,
        "Invalid email or password"
      );

      assert.equal(
        (response.headers["set-cookie"] ?? []).length,
        0
      );
    }

    assert.equal(
      await countSessions(userId),
      sessionsBefore
    );
  } finally {
    await prisma.user.update({
      where: {
        id: userId,
      },
      data: {
        status: "ACTIVE",
      },
    });
  }
});

test("upgrades an outdated Argon2id password hash", async () => {
  const oldHash = await argon2.hash(
    password,
    {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    }
  );

  await prisma.user.update({
    where: {
      id: userId,
    },
    data: {
      passwordHash: oldHash,
    },
  });

  const sessionsBefore =
    await countSessions(userId);

  const response = await login({
    email: testEmail,
    password,
  });

  assert.equal(response.status, 200);

  const updatedUser =
    await getUser(userId);

  assert.notEqual(
    updatedUser.passwordHash,
    oldHash
  );

  assert.equal(
    await verifyPassword(
      password,
      updatedUser.passwordHash
    ),
    true
  );

  assert.equal(
    argon2.needsRehash(
      updatedUser.passwordHash,
      {
        memoryCost: 65536,
        timeCost: 3,
        parallelism: 1,
      }
    ),
    false
  );

  assert.equal(
    await countSessions(userId),
    sessionsBefore + 1
  );
});

test("rejects malformed login input", async () => {
  const response = await login({
    email: "invalid-email",
    password,
  });

  assert.equal(response.status, 400);

  assert.equal(
    (response.headers["set-cookie"] ?? []).length,
    0
  );
});

/*
 * STEP 31
 * Verify real PostgreSQL transaction rollback.
 */

test("rolls back login updates if token issuance fails", async () => {
  // Use an outdated hash to verify that password
  // rehashing is also rolled back.
  const oldHash = await argon2.hash(
    password,
    {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    }
  );

  const user = await createTestUser({
    passwordHash: oldHash,
  });

  const beforeLogin =
    await getUser(user.id);

  const sessionsBefore =
    await countSessions(user.id);

  const failingService = createAuthService({
    db: prisma,

    tokenIssuer: () => {
      throw new Error(
        "Simulated token issuance failure"
      );
    },
  });

  await assert.rejects(
    () =>
      failingService.loginUser({
        email: user.email,
        password,
      }),

    /Simulated token issuance failure/
  );

  const afterLogin =
    await getUser(user.id);

  assert.deepEqual(
    afterLogin.lastLoginAt,
    beforeLogin.lastLoginAt
  );

  assert.equal(
    afterLogin.passwordHash,
    beforeLogin.passwordHash
  );

  assert.equal(
    await countSessions(user.id),
    sessionsBefore
  );
});

test("rolls back login updates if refresh token persistence fails", async () => {
  const user = await createTestUser();

  // Seed a token hash to deliberately create
  // a database unique constraint conflict.
  const existingTokenHash =
    hashRefreshToken(randomUUID());

  await prisma.refreshToken.create({
    data: {
      id: randomUUID(),

      userId: user.id,

      tokenHash: existingTokenHash,

      familyId: randomUUID(),

      expiresAt: new Date(
        Date.now() + 604800000
      ),
    },
  });

  const beforeLogin =
    await getUser(user.id);

  const sessionsBefore =
    await countSessions(user.id);

  const failingService = createAuthService({
    db: prisma,

    refreshTokenHasher: () =>
      existingTokenHash,
  });

  await assert.rejects(
    () =>
      failingService.loginUser({
        email: user.email,
        password,
      }),

    { code: "P2002" }
  );

  const afterLogin =
    await getUser(user.id);

  assert.deepEqual(
    afterLogin.lastLoginAt,
    beforeLogin.lastLoginAt
  );

  assert.equal(
    afterLogin.passwordHash,
    beforeLogin.passwordHash
  );

  assert.equal(
    await countSessions(user.id),
    sessionsBefore
  );
});

/*
 * STEP 32
 * Concurrent password change protection.
 */

test("prevents session creation when a password changes during login", async () => {
  const user = await createTestUser();

  const changedHash = await hashPassword(
    "New fictional integration test password"
  );

  const beforeLogin =
    await getUser(user.id);

  const sessionsBefore =
    await countSessions(user.id);

  const racingService = createAuthService({
    db: prisma,

    passwordVerifier: async (
      suppliedPassword,
      passwordHash
    ) => {
      const valid = await verifyPassword(
        suppliedPassword,
        passwordHash
      );

      if (valid) {
        // Simulate a concurrent password change
        // after verification but before issuance.
        await prisma.user.update({
          where: {
            id: user.id,
          },
          data: {
            passwordHash: changedHash,
          },
        });
      }

      return valid;
    },
  });

  await assert.rejects(
    () =>
      racingService.loginUser({
        email: user.email,
        password,
      }),

    {
      statusCode: 401,
      message: "Invalid email or password",
    }
  );

  const afterLogin =
    await getUser(user.id);

  assert.equal(
    afterLogin.passwordHash,
    changedHash
  );

  assert.deepEqual(
    afterLogin.lastLoginAt,
    beforeLogin.lastLoginAt
  );

  assert.equal(
    await countSessions(user.id),
    sessionsBefore
  );
});

/*
 * Existing login rate limiting test.
 * Keep this as the final HTTP login test.
 */

test("enforces login rate limiting", async () => {
  // The earlier API tests made seven login requests.
  // Transaction tests call the service directly,
  // so they do not consume HTTP rate limits.

  for (let i = 0; i < 3; i += 1) {
    const response = await login({
      email: testEmail,
      password: "incorrect password",
    });

    assert.equal(response.status, 401);
  }

  const blockedResponse = await login({
    email: testEmail,
    password,
  });

  assert.equal(blockedResponse.status, 429);
});