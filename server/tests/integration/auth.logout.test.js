import {
    test,
    before,
    after,
  } from "node:test";
  
  import assert from "node:assert/strict";
  import { randomUUID } from "node:crypto";
  
  import request from "supertest";
  
  import app from "../../src/app.js";
  import prisma from "../../src/config/prisma.js";
  
  import jwtConfig from "../../src/config/jwt.config.js";
  
  import {
    loginUser,
  } from "../../src/services/auth.service.js";
  
  import {
    refreshSession,
  } from "../../src/services/refresh.service.js";
  
  import {
    hashPassword,
  } from "../../src/services/password.service.js";
  
  import {
    verifyRefreshToken,
  } from "../../src/services/token.service.js";
  
  const testPassword =
    "A fictional logout integration password";
  
  const testUserIds = [];
  
  let safeTestDatabase = false;
  
  before(async () => {
    await prisma.$connect();
  
    const result = await prisma.$queryRaw`
      SELECT current_database() AS database
    `;
  
    assert.equal(
      result[0].database,
  
      "headshot_ai_test",
  
      "Logout tests must use the test database"
    );
  
    safeTestDatabase = true;
  });
  
  after(async () => {
    try {
      if (
        safeTestDatabase &&
        testUserIds.length > 0
      ) {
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
  
  async function createTestUser() {
    assert.equal(
      safeTestDatabase,
      true
    );
  
    const user = await prisma.user.create({
      data: {
        name: "Logout Integration Test",
  
        email:
          `logout-${randomUUID()}@example.com`,
  
        passwordHash:
          await hashPassword(testPassword),
      },
    });
  
    testUserIds.push(user.id);
  
    return user;
  }
  
  async function createSession(user) {
    return loginUser({
      email: user.email,
  
      password: testPassword,
    });
  }
  
  function authRequest(endpoint, token) {
    const req = request(app)
      .post(`/api/v1/auth/${endpoint}`);
  
    if (token !== undefined) {
      req.set(
        "Cookie",
  
        `${jwtConfig.refreshCookieName}=${encodeURIComponent(token)}`
      );
    }
  
    return req.send({});
  }
  
  async function countActiveSessions(
    userId,
    familyId
  ) {
    return prisma.refreshToken.count({
      where: {
        userId,
  
        ...(familyId
          ? { familyId }
          : {}),
  
        revokedAt: null,
  
        expiresAt: {
          gt: new Date(),
        },
      },
    });
  }
  
  function assertCookieCleared(response) {
    const cookies =
      response.headers["set-cookie"] ?? [];
  
    const cookie = cookies.find(
      (value) =>
        value.startsWith(
          `${jwtConfig.refreshCookieName}=;`
        )
    );
  
    assert.ok(
      cookie,
  
      "Refresh cookie should be cleared"
    );
  
    assert.match(cookie, /HttpOnly/i);
  
    assert.match(
      cookie,
      /Path=\/api\/v1\/auth/i
    );
  
    assert.match(cookie, /SameSite=Lax/i);
  
    assert.match(cookie, /Expires=/i);
  
    assert.equal(
      /;\s*Secure(?:;|$)/i.test(cookie),
  
      jwtConfig.cookieSecure
    );
  }
  
  /*
   * TEST 1
   * Current-session logout and refresh rejection.
   */
  
  test("logs out the current session without affecting another session", async () => {
    const user = await createTestUser();
  
    const first =
      await createSession(user);
  
    const second =
      await createSession(user);
  
    const firstClaims =
      verifyRefreshToken(first.refreshToken);
  
    const secondClaims =
      verifyRefreshToken(second.refreshToken);
  
    const response = await authRequest(
      "logout",
  
      first.refreshToken
    );
  
    assert.equal(response.status, 204);
  
    assert.equal(response.text, "");
  
    assert.equal(
      response.headers["cache-control"],
  
      "no-store"
    );
  
    assertCookieCleared(response);
  
    const revokedToken =
      await prisma.refreshToken.findUniqueOrThrow({
        where: {
          id: firstClaims.jti,
        },
      });
  
    assert.ok(revokedToken.revokedAt);
  
    assert.equal(
      revokedToken.revocationReason,
  
      "LOGOUT"
    );
  
    assert.equal(
      await countActiveSessions(
        user.id,
        firstClaims.sid
      ),
  
      0
    );
  
    assert.equal(
      await countActiveSessions(
        user.id,
        secondClaims.sid
      ),
  
      1
    );
  
    const refreshResponse =
      await authRequest(
        "refresh",
        first.refreshToken
      );
  
    assert.equal(
      refreshResponse.status,
      401
    );
  });
  
  /*
   * TEST 2
   * Idempotent current-session logout.
   */
  
  test("supports repeated logout and missing or invalid cookies", async () => {
    const user =
      await createTestUser();
  
    const session =
      await createSession(user);
  
    const first = await authRequest(
      "logout",
  
      session.refreshToken
    );
  
    assert.equal(first.status, 204);
  
    for (const token of [
      session.refreshToken,
      undefined,
      "invalid-token",
    ]) {
      const response = await authRequest(
        "logout",
        token
      );
  
      assert.equal(response.status, 204);
  
      assertCookieCleared(response);
    }
  
    assert.equal(
      await countActiveSessions(user.id),
  
      0
    );
  });
  
  /*
   * TEST 3
   * Account-wide logout and user isolation.
   */
  
  test("logs out all sessions of one user without affecting another user", async () => {
    const firstUser =
      await createTestUser();
  
    const secondUser =
      await createTestUser();
  
    const firstSession =
      await createSession(firstUser);
  
    const secondSession =
      await createSession(firstUser);
  
    await createSession(firstUser);
  
    await createSession(secondUser);
  
    assert.equal(
      await countActiveSessions(
        firstUser.id
      ),
  
      3
    );
  
    const response = await authRequest(
      "logout-all",
  
      firstSession.refreshToken
    );
  
    assert.equal(response.status, 204);
  
    assertCookieCleared(response);
  
    assert.equal(
      await countActiveSessions(
        firstUser.id
      ),
  
      0
    );
  
    assert.equal(
      await countActiveSessions(
        secondUser.id
      ),
  
      1
    );
  
    const refreshResponse =
      await authRequest(
        "refresh",
  
        secondSession.refreshToken
      );
  
    assert.equal(
      refreshResponse.status,
      401
    );
  });
  
  /*
   * TEST 4
   * Authorization for account-wide logout.
   */
  
  test("rejects account-wide logout without an active refresh credential", async () => {
    const user =
      await createTestUser();
  
    const session =
      await createSession(user);
  
    await refreshSession(
      session.refreshToken
    );
  
    for (const invalidToken of [
      undefined,
      "invalid-token",
      session.refreshToken,
    ]) {
      const response =
        await authRequest(
          "logout-all",
          invalidToken
        );
  
      assert.equal(
        response.status,
        401
      );
  
      assertCookieCleared(response);
    }
  
    // The old rotated credential must not
    // authorize account-wide session revocation.
    assert.equal(
      await countActiveSessions(user.id),
  
      1
    );
  });
  
  /*
   * TEST 5
   * Logout after token rotation.
   */
  
  test("revokes a session family when logout uses its previously rotated token", async () => {
    const user =
      await createTestUser();
  
    const original =
      await createSession(user);
  
    const claims =
      verifyRefreshToken(
        original.refreshToken
      );
  
    const replacement =
      await refreshSession(
        original.refreshToken
      );
  
    const response =
      await authRequest(
        "logout",
        original.refreshToken
      );
  
    assert.equal(response.status, 204);
  
    assert.equal(
      await countActiveSessions(
        user.id,
        claims.sid
      ),
  
      0
    );
  
    const replacementClaims =
      verifyRefreshToken(
        replacement.refreshToken
      );
  
    const replacementRecord =
      await prisma.refreshToken.findUniqueOrThrow({
        where: {
          id: replacementClaims.jti,
        },
      });
  
    assert.equal(
      replacementRecord.revocationReason,
  
      "LOGOUT"
    );
  });
  
  /*
   * TEST 6
   * Inactive accounts.
   */
  
  test("rejects logout-all for a suspended account", async () => {
    const user =
      await createTestUser();
  
    const session =
      await createSession(user);
  
    await prisma.user.update({
      where: {
        id: user.id,
      },
  
      data: {
        status: "SUSPENDED",
      },
    });
  
    const response = await authRequest(
      "logout-all",
  
      session.refreshToken
    );
  
    assert.equal(response.status, 401);
  });
  
  /*
   * TEST 7
   * Concurrent refresh and logout.
   */
  
  test("prevents a concurrent refresh from keeping a logged-out family active", async () => {
    const user =
      await createTestUser();
  
    const session =
      await createSession(user);
  
    const claims =
      verifyRefreshToken(
        session.refreshToken
      );
  
    const [
      refreshResponse,
      logoutResponse,
    ] = await Promise.all([
      authRequest(
        "refresh",
        session.refreshToken
      ),
  
      authRequest(
        "logout",
        session.refreshToken
      ),
    ]);
  
    assert.equal(
      logoutResponse.status,
  
      204
    );
  
    assert.ok(
      [200, 401].includes(
        refreshResponse.status
      )
    );
  
    assert.equal(
      await countActiveSessions(
        user.id,
        claims.sid
      ),
  
      0
    );
  });
  
  /*
   * TEST 8
   * Origin validation.
   */
  
  test("rejects logout from disallowed origins", async () => {
    const response =
      await request(app)
        .post("/api/v1/auth/logout")
        .set(
          "Origin",
          "https://untrusted.example"
        )
        .send({});
  
    assert.equal(response.status, 403);
  });
  
  /*
   * TEST 9
   * JSON content type validation.
   */
  
  test("rejects non-JSON logout requests", async () => {
    const response =
      await request(app)
        .post("/api/v1/auth/logout")
        .type("form")
        .send({});
  
    assert.equal(response.status, 415);
  });
  
  /*
   * TEST 10
   * Rate limiting — keep this test last.
   */
  
  test("enforces logout rate limiting", async () => {
    let blocked = false;
  
    for (let i = 0; i <= 20; i += 1) {
      const response =
        await authRequest("logout");
  
      if (response.status === 429) {
        blocked = true;
        break;
      }
  
      assert.equal(
        response.status,
        204
      );
    }
  
    assert.equal(blocked, true);
  });