import {
    test,
  } from "node:test";
  
  import assert from "node:assert/strict";
  
  import {
    randomUUID,
  } from "node:crypto";
  
  import jwt from "jsonwebtoken";
  
  import jwtConfig from "../../src/config/jwt.config.js";
  
  import {
    createTokenPair,
    hashRefreshToken,
    verifyAccessToken,
    verifyRefreshToken,
  } from "../../src/services/token.service.js";
  
  test("creates valid access and refresh tokens", () => {
    const userId = randomUUID();
  
    const tokens = createTokenPair(userId);
  
    const access = verifyAccessToken(
      tokens.accessToken
    );
  
    const refresh = verifyRefreshToken(
      tokens.refreshToken
    );
  
    assert.equal(access.sub, userId);
    assert.equal(refresh.sub, userId);
  
    assert.equal(access.type, "access");
    assert.equal(refresh.type, "refresh");
  
    assert.equal(
      access.sid,
      refresh.sid
    );
  
    assert.notEqual(
      access.jti,
      refresh.jti
    );
  
    assert.equal(
      refresh.jti,
      tokens.refreshTokenId
    );
  });
  
  test("uses configured token expiration durations", () => {
    const tokens = createTokenPair(
      randomUUID()
    );
  
    const access = verifyAccessToken(
      tokens.accessToken
    );
  
    const refresh = verifyRefreshToken(
      tokens.refreshToken
    );
  
    assert.equal(
      access.exp - access.iat,
      jwtConfig.accessTtlSeconds
    );
  
    assert.equal(
      refresh.exp - refresh.iat,
      jwtConfig.refreshTtlSeconds
    );
  
    assert.equal(
      tokens.refreshExpiresAt.getTime(),
      refresh.exp * 1000
    );
  });
  
  test("generates unique sessions for separate logins", () => {
    const userId = randomUUID();
  
    const first = createTokenPair(userId);
    const second = createTokenPair(userId);
  
    assert.notEqual(
      first.accessToken,
      second.accessToken
    );
  
    assert.notEqual(
      first.refreshToken,
      second.refreshToken
    );
  
    assert.notEqual(
      first.familyId,
      second.familyId
    );
  
    assert.notEqual(
      first.refreshTokenId,
      second.refreshTokenId
    );
  });
  
  test("hashes refresh tokens using SHA-256", () => {
    const tokens = createTokenPair(
      randomUUID()
    );
  
    const hash = hashRefreshToken(
      tokens.refreshToken
    );
  
    assert.equal(hash.length, 64);
  
    assert.match(hash, /^[a-f0-9]{64}$/);
  
    assert.notEqual(
      hash,
      tokens.refreshToken
    );
  
    assert.equal(
      hash,
      hashRefreshToken(tokens.refreshToken)
    );
  });
  
  test("rejects refresh tokens as access tokens", () => {
    const tokens = createTokenPair(
      randomUUID()
    );
  
    assert.throws(
      () => verifyAccessToken(tokens.refreshToken),
      { statusCode: 401 }
    );
  });
  
  test("rejects access tokens as refresh tokens", () => {
    const tokens = createTokenPair(
      randomUUID()
    );
  
    assert.throws(
      () => verifyRefreshToken(tokens.accessToken),
      { statusCode: 401 }
    );
  });
  
  test("rejects expired tokens", () => {
    const issuedAt = new Date(
      Date.now() -
        (jwtConfig.refreshTtlSeconds + 60) * 1000
    );
  
    const tokens = createTokenPair(
      randomUUID(),
      { issuedAt }
    );
  
    assert.throws(
      () => verifyAccessToken(tokens.accessToken),
      { statusCode: 401 }
    );
  
    assert.throws(
      () => verifyRefreshToken(tokens.refreshToken),
      { statusCode: 401 }
    );
  });
  
  test("rejects tokens with invalid signatures", () => {
    const tokens = createTokenPair(
      randomUUID()
    );
  
    const [header, payload, signature] =
      tokens.accessToken.split(".");
  
    const modifiedSignature =
      (signature[0] === "A" ? "B" : "A") +
      signature.slice(1);
  
    const modifiedToken =
      `${header}.${payload}.${modifiedSignature}`;
  
    assert.throws(
      () => verifyAccessToken(modifiedToken),
      { statusCode: 401 }
    );
  });
  
  test("rejects tokens with an invalid audience", () => {
    const token = jwt.sign(
      {
        type: "access",
        sid: randomUUID(),
      },
  
      Buffer.from(
        jwtConfig.accessSecret,
        "hex"
      ),
  
      {
        algorithm: "HS256",
  
        subject: randomUUID(),
        jwtid: randomUUID(),
  
        issuer: jwtConfig.issuer,
        audience: "another-application",
  
        expiresIn: 900,
      }
    );
  
    assert.throws(
      () => verifyAccessToken(token),
      { statusCode: 401 }
    );
  });
  
  test("rejects malformed tokens", () => {
    assert.throws(
      () => verifyAccessToken("invalid-token"),
      { statusCode: 401 }
    );
  });

  test("preserves the original session deadline during rotation", () => {
    const userId = randomUUID();
  
    const issuedAt = new Date(
      Math.floor(Date.now() / 1000) * 1000
    );
  
    const originalTokens = createTokenPair(
      userId,
  
      { issuedAt }
    );
  
    const replacementIssuedAt = new Date(
      originalTokens.refreshExpiresAt.getTime() -
        30000
    );
  
    const replacementTokens = createTokenPair(
      userId,
  
      {
        issuedAt: replacementIssuedAt,
  
        familyId: originalTokens.familyId,
  
        refreshExpiresAt:
          originalTokens.refreshExpiresAt,
      }
    );
  
    assert.equal(
      replacementTokens.familyId,
      originalTokens.familyId
    );
  
    assert.notEqual(
      replacementTokens.refreshTokenId,
      originalTokens.refreshTokenId
    );
  
    assert.equal(
      replacementTokens.refreshExpiresAt.getTime(),
  
      originalTokens.refreshExpiresAt.getTime()
    );
  
    assert.equal(
      replacementTokens.accessExpiresInSeconds,
      30
    );
  });