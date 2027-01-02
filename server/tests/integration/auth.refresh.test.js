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
    createRefreshService,
  } from "../../src/services/refresh.service.js";
  
  import {
    hashPassword,
  } from "../../src/services/password.service.js";
  
  import {
    createTokenPair,
    hashRefreshToken,
    verifyAccessToken,
    verifyRefreshToken,
  } from "../../src/services/token.service.js";
  
  const testPassword =
    "A fictional refresh integration password";
  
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
  
      "Refresh tests must use the test database"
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
  
  async function createSession() {
    assert.equal(
      safeTestDatabase,
      true
    );
  
    const user = await prisma.user.create({
      data: {
        name: "Refresh Integration Test",
  
        email:
          `refresh-${randomUUID()}@example.com`,
  
        passwordHash:
          await hashPassword(testPassword),
      },
    });
  
    testUserIds.push(user.id);
  
    const session = await loginUser({
      email: user.email,
  
      password: testPassword,
    });
  
    return {
      user,
      session,
    };
  }
  
  function refreshRequest(token) {
    const req = request(app)
      .post("/api/v1/auth/refresh");
  
    if (token !== undefined) {
      req.set(
        "Cookie",
  
        `${jwtConfig.refreshCookieName}=${encodeURIComponent(token)}`
      );
    }
  
    return req.send({});
  }
  
  function readRefreshCookie(response) {
    const cookies =
      response.headers["set-cookie"] ?? [];
  
    const refreshCookie = cookies.find(
      (cookie) =>
        cookie.startsWith(
          `${jwtConfig.refreshCookieName}=`
        )
    );
  
    assert.ok(refreshCookie);
  
    assert.match(refreshCookie, /HttpOnly/i);
  
    assert.match(
      refreshCookie,
      /Path=\/api\/v1\/auth/i
    );
  
    assert.match(
      refreshCookie,
      /SameSite=Lax/i
    );
  
    assert.equal(
      /;\s*Secure(?:;|$)/i.test(refreshCookie),
  
      jwtConfig.cookieSecure
    );
  
    const value = refreshCookie
      .split(";")[0]
      .slice(
        jwtConfig.refreshCookieName.length + 1
      );
  
    return decodeURIComponent(value);
  }
  
  async function getToken(id) {
    return prisma.refreshToken.findUniqueOrThrow({
      where: {
        id,
      },
    });
  }
  
  async function countActiveFamily(
    userId,
    familyId
  ) {
    return prisma.refreshToken.count({
      where: {
        userId,
  
        familyId,
  
        revokedAt: null,
  
        expiresAt: {
          gt: new Date(),
        },
      },
    });
  }
  
  /*
   * Successful rotation.
   */
  
  test("rotates refresh tokens and preserves the session deadline", async () => {
    const {
      user,
      session,
    } = await createSession();
  
    const oldClaims = verifyRefreshToken(
      session.refreshToken
    );
  
    const response = await refreshRequest(
      session.refreshToken
    );
  
    assert.equal(response.status, 200);
  
    assert.equal(
      response.headers["cache-control"],
  
      "no-store"
    );
  
    const { data } = response.body;
  
    assert.equal(data.user.id, user.id);
  
    assert.equal(
      Object.hasOwn(data, "refreshToken"),
      false
    );
  
    assert.equal(
      Object.hasOwn(data.user, "passwordHash"),
      false
    );
  
    const accessClaims = verifyAccessToken(
      data.accessToken
    );
  
    const replacementToken =
      readRefreshCookie(response);
  
    const replacementClaims =
      verifyRefreshToken(replacementToken);
  
    assert.equal(
      replacementClaims.sid,
      oldClaims.sid
    );
  
    assert.equal(
      accessClaims.sid,
      oldClaims.sid
    );
  
    assert.equal(
      accessClaims.sub,
      user.id
    );
  
    assert.equal(
      replacementClaims.exp,
      oldClaims.exp
    );
  
    assert.notEqual(
      replacementClaims.jti,
      oldClaims.jti
    );
  
    const previous =
      await getToken(oldClaims.jti);
  
    const replacement =
      await getToken(replacementClaims.jti);
  
    assert.ok(previous.revokedAt);
  
    assert.ok(previous.lastUsedAt);
  
    assert.equal(
      previous.revocationReason,
  
      "ROTATED"
    );
  
    assert.equal(
      previous.replacedByTokenId,
  
      replacement.id
    );
  
    assert.equal(
      replacement.tokenHash,
  
      hashRefreshToken(replacementToken)
    );
  
    assert.equal(
      replacement.revokedAt,
      null
    );
  
    assert.equal(
      await countActiveFamily(
        user.id,
        oldClaims.sid
      ),
  
      1
    );
  
    // Confirm that the replacement can also
    // be used for another valid rotation.
    const secondResponse =
      await refreshRequest(replacementToken);
  
    assert.equal(
      secondResponse.status,
      200
    );
  
    const latestToken =
      readRefreshCookie(secondResponse);
  
    const latestClaims =
      verifyRefreshToken(latestToken);
  
    assert.equal(
      latestClaims.exp,
      oldClaims.exp
    );
  
    assert.equal(
      await countActiveFamily(
        user.id,
        oldClaims.sid
      ),
  
      1
    );
  });
  
  /*
   * Invalid refresh requests.
   */
  
  test("rejects missing and malformed refresh cookies", async () => {
    for (const token of [
      undefined,
      "invalid-refresh-token",
    ]) {
      const response =
        await refreshRequest(token);
  
      assert.equal(response.status, 401);
  
      assert.equal(
        readRefreshCookie(response),
        ""
      );
    }
  });
  
  test("rejects expired refresh tokens", async () => {
    const { user } =
      await createSession();
  
    const expiredTokens = createTokenPair(
      user.id,
  
      {
        issuedAt: new Date(
          Date.now() -
            (
              jwtConfig.refreshTtlSeconds +
              60
            ) * 1000
        ),
      }
    );
  
    await prisma.refreshToken.create({
      data: {
        id: expiredTokens.refreshTokenId,
  
        userId: user.id,
  
        familyId: expiredTokens.familyId,
  
        tokenHash: hashRefreshToken(
          expiredTokens.refreshToken
        ),
  
        expiresAt:
          expiredTokens.refreshExpiresAt,
      },
    });
  
    const response = await refreshRequest(
      expiredTokens.refreshToken
    );
  
    assert.equal(response.status, 401);
  });
  
  /*
   * Reuse detection and session family isolation.
   */
  
  test("revokes a reused token family without affecting another session", async () => {
    const {
      user,
      session,
    } = await createSession();
  
    // Create an independent login session
    // belonging to the same user.
    const otherSession = await loginUser({
      email: user.email,
      password: testPassword,
    });
  
    const oldClaims = verifyRefreshToken(
      session.refreshToken
    );
  
    const otherClaims = verifyRefreshToken(
      otherSession.refreshToken
    );
  
    assert.notEqual(
      oldClaims.sid,
      otherClaims.sid
    );
  
    const firstResponse =
      await refreshRequest(
        session.refreshToken
      );
  
    assert.equal(
      firstResponse.status,
      200
    );
  
    const replacementToken =
      readRefreshCookie(firstResponse);
  
    const replacementClaims =
      verifyRefreshToken(replacementToken);
  
    // Replay the original refresh token.
    const replayResponse =
      await refreshRequest(
        session.refreshToken
      );
  
    assert.equal(
      replayResponse.status,
      401
    );
  
    const revokedReplacement =
      await getToken(
        replacementClaims.jti
      );
  
    assert.ok(
      revokedReplacement.revokedAt
    );
  
    assert.equal(
      revokedReplacement.revocationReason,
  
      "REUSE_DETECTED"
    );
  
    assert.equal(
      await countActiveFamily(
        user.id,
        oldClaims.sid
      ),
  
      0
    );
  
    assert.equal(
      await countActiveFamily(
        user.id,
        otherClaims.sid
      ),
  
      1
    );
  
    // The revoked replacement must also fail.
    const revokedResponse =
      await refreshRequest(replacementToken);
  
    assert.equal(
      revokedResponse.status,
      401
    );
  });
  
  /*
   * Real concurrent refresh requests.
   */
  
  test("prevents two concurrent requests from leaving multiple active refresh tokens", async () => {
    const {
      user,
      session,
    } = await createSession();
  
    const claims = verifyRefreshToken(
      session.refreshToken
    );
  
    const responses = await Promise.all([
      refreshRequest(session.refreshToken),
  
      refreshRequest(session.refreshToken),
    ]);
  
    const statuses = responses
      .map((response) => response.status)
      .sort((a, b) => a - b);
  
    assert.deepEqual(
      statuses,
      [200, 401]
    );
  
    // Strict reuse policy: the duplicate request
    // revokes the successfully rotated token.
    assert.equal(
      await countActiveFamily(
        user.id,
        claims.sid
      ),
  
      0
    );
  });
  
  /*
   * Current account status validation.
   */
  
  test("revokes the session when an account is suspended", async () => {
    const {
      user,
      session,
    } = await createSession();
  
    const claims = verifyRefreshToken(
      session.refreshToken
    );
  
    await prisma.user.update({
      where: {
        id: user.id,
      },
  
      data: {
        status: "SUSPENDED",
      },
    });
  
    const response = await refreshRequest(
      session.refreshToken
    );
  
    assert.equal(response.status, 401);
  
    const token = await getToken(
      claims.jti
    );
  
    assert.ok(token.revokedAt);
  
    assert.equal(
      token.revocationReason,
  
      "ACCOUNT_DISABLED"
    );
  });
  
  /*
   * Transaction rollback.
   */
  
  test("rolls back old-token revocation if replacement issuance fails", async () => {
    const {
      user,
      session,
    } = await createSession();
  
    const claims = verifyRefreshToken(
      session.refreshToken
    );
  
    const failingService =
      createRefreshService({
        db: prisma,
  
        tokenIssuer: () => {
          throw new Error(
            "Simulated rotation failure"
          );
        },
      });
  
    await assert.rejects(
      () =>
        failingService.refreshSession(
          session.refreshToken
        ),
  
      /Simulated rotation failure/
    );
  
    const original =
      await getToken(claims.jti);
  
    assert.equal(
      original.revokedAt,
      null
    );
  
    assert.equal(
      original.replacedByTokenId,
      null
    );
  
    assert.equal(
      await countActiveFamily(
        user.id,
        claims.sid
      ),
  
      1
    );
  });
  
  /*
   * Origin and content type protection.
   */
  
  test("rejects refresh requests from disallowed origins", async () => {
    const response = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Origin", "https://untrusted.example")
      .send({});
  
    assert.equal(response.status, 403);
  });
  
  test("rejects non-JSON refresh requests", async () => {
    const response = await request(app)
      .post("/api/v1/auth/refresh")
      .type("form")
      .send({});
  
    assert.equal(response.status, 415);
  });
  
  /*
   * Keep the rate limiting test last.
   */
  
  test("enforces refresh request rate limiting", async () => {
    let rateLimited = false;
  
    // Previous tests have already consumed
    // some requests in the limiter window.
    for (let i = 0; i <= 20; i += 1) {
      const response =
        await refreshRequest();
  
      if (response.status === 429) {
        rateLimited = true;
        break;
      }
  
      assert.equal(
        response.status,
        401
      );
    }
  
    assert.equal(
      rateLimited,
      true
    );
  });