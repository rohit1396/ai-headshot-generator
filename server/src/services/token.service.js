import {
    randomUUID,
    createHash,
  } from "node:crypto";
  
  import jwt from "jsonwebtoken";
  
  import jwtConfig from "../config/jwt.config.js";
  import AppError from "../utils/AppError.js";
  
  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  
  function isUuid(value) {
    return (
      typeof value === "string" &&
      uuidPattern.test(value)
    );
  }
  
  function signToken({
    userId,
    tokenId,
    familyId,
    type,
    secret,
    audience,
    expiresIn,
    issuedAtSeconds,
  }) {
    return jwt.sign(
      {
        type,
        sid: familyId,
        iat: issuedAtSeconds,
      },
  
      Buffer.from(secret, "hex"),
  
      {
        algorithm: jwtConfig.algorithm,
  
        subject: userId,
        jwtid: tokenId,
  
        issuer: jwtConfig.issuer,
        audience,
  
        expiresIn,
      }
    );
  }
  
  export function createTokenPair(
    userId,
    {
      issuedAt = new Date(),
      familyId = randomUUID(),
      refreshExpiresAt,
    } = {}
  ) {
    if (!isUuid(userId) || !isUuid(familyId)) {
      throw new Error(
        "Invalid token identity configuration"
      );
    }
  
    const issuedAtSeconds = Math.floor(
      issuedAt.getTime() / 1000
    );
  
    if (
      !Number.isSafeInteger(issuedAtSeconds) ||
      issuedAtSeconds <= 0
    ) {
      throw new Error("Invalid token issuance time");
    }
  
    const defaultRefreshExpiration =
      issuedAtSeconds +
      jwtConfig.refreshTtlSeconds;
  
    let refreshExpiration =
      defaultRefreshExpiration;
  
    // Preserve the original session deadline
    // during refresh token rotation.
    if (refreshExpiresAt !== undefined) {
      if (
        !(refreshExpiresAt instanceof Date) ||
        !Number.isFinite(
          refreshExpiresAt.getTime()
        )
      ) {
        throw new Error(
          "Invalid refresh expiration"
        );
      }
  
      refreshExpiration = Math.min(
        defaultRefreshExpiration,
  
        Math.floor(
          refreshExpiresAt.getTime() / 1000
        )
      );
    }
  
    const refreshTtlSeconds =
      refreshExpiration - issuedAtSeconds;
  
    if (refreshTtlSeconds <= 0) {
      throw new Error(
        "Session has already expired"
      );
    }
  
    // Do not issue an access token that outlives
    // the remaining session lifetime.
    const accessTtlSeconds = Math.min(
      jwtConfig.accessTtlSeconds,
      refreshTtlSeconds
    );
  
    const accessTokenId = randomUUID();
    const refreshTokenId = randomUUID();
  
    const accessToken = signToken({
      userId,
  
      tokenId: accessTokenId,
      familyId,
  
      type: "access",
  
      secret: jwtConfig.accessSecret,
      audience: jwtConfig.accessAudience,
  
      expiresIn: accessTtlSeconds,
      issuedAtSeconds,
    });
  
    const refreshToken = signToken({
      userId,
  
      tokenId: refreshTokenId,
      familyId,
  
      type: "refresh",
  
      secret: jwtConfig.refreshSecret,
      audience: jwtConfig.refreshAudience,
  
      expiresIn: refreshTtlSeconds,
      issuedAtSeconds,
    });
  
    return {
      accessToken,
      refreshToken,
  
      accessTokenId,
      refreshTokenId,
      familyId,
  
      accessExpiresInSeconds:
        accessTtlSeconds,
  
      refreshExpiresAt: new Date(
        refreshExpiration * 1000
      ),
    };
  }
  
  export function hashRefreshToken(token) {
    if (
      typeof token !== "string" ||
      token.length === 0
    ) {
      throw new Error("Invalid refresh token");
    }
  
    return createHash("sha256")
      .update(token, "utf8")
      .digest("hex");
  }
  
  function verifyToken(token, type) {
    const isAccess = type === "access";
  
    const secret = isAccess
      ? jwtConfig.accessSecret
      : jwtConfig.refreshSecret;
  
    const audience = isAccess
      ? jwtConfig.accessAudience
      : jwtConfig.refreshAudience;
  
    if (
      typeof token !== "string" ||
      token.length === 0 ||
      token.length > 4096
    ) {
      throw new AppError(
        "Invalid or expired token",
        401,
        "INVALID_TOKEN"
      );
    }
  
    let payload;
  
    try {
      payload = jwt.verify(
        token,
  
        Buffer.from(secret, "hex"),
  
        {
          algorithms: [jwtConfig.algorithm],
  
          issuer: jwtConfig.issuer,
          audience,
        }
      );
    } catch {
      throw new AppError(
        "Invalid or expired token",
        401,
        "INVALID_TOKEN"
      );
    }
  
    if (
      !payload ||
      typeof payload !== "object" ||
      payload.type !== type ||
      !isUuid(payload.sub) ||
      !isUuid(payload.jti) ||
      !isUuid(payload.sid) ||
      !Number.isSafeInteger(payload.iat) ||
      !Number.isSafeInteger(payload.exp) ||
      payload.exp <= payload.iat
    ) {
      throw new AppError(
        "Invalid or expired token",
        401,
        "INVALID_TOKEN"
      );
    }
  
    return payload;
  }
  
  export function verifyAccessToken(token) {
    return verifyToken(token, "access");
  }
  
  export function verifyRefreshToken(token) {
    return verifyToken(token, "refresh");
  }