import {
    setTimeout as delay,
  } from "node:timers/promises";
  
  import prisma from "../config/prisma.js";
  
  import AppError from "../utils/AppError.js";
  
  import {
    publicUserSelect,
  } from "../utils/user.select.js";
  
  import {
    createTokenPair,
    verifyRefreshToken,
    hashRefreshToken,
  } from "./token.service.js";
  
  const MAX_TRANSACTION_ATTEMPTS = 3;
  
  class RotationConflict extends Error {}
  
  function invalidRefreshToken() {
    return new AppError(
      "Invalid or expired refresh token",
      401,
      "INVALID_REFRESH_TOKEN"
    );
  }
  
  function canRetryTransaction(error) {
    return (
      error?.code === "P2034" ||
      error instanceof RotationConflict
    );
  }
  
  export function createRefreshService({
    db = prisma,
  
    tokenVerifier = verifyRefreshToken,
  
    tokenHasher = hashRefreshToken,
  
    tokenIssuer = createTokenPair,
  
    now = () => new Date(),
  } = {}) {
    async function revokeTokenFamily(
      tx,
      {
        userId,
        familyId,
        revokedAt,
        reason,
      }
    ) {
      return tx.refreshToken.updateMany({
        where: {
          userId,
          familyId,
          revokedAt: null,
        },
  
        data: {
          revokedAt,
          revocationReason: reason,
        },
      });
    }
  
    async function rotateToken(
      tx,
      {
        claims,
        tokenHash,
      }
    ) {
      const currentTime = now();
  
      // Find the exact token using its stored hash.
      const existingToken =
        await tx.refreshToken.findUnique({
          where: {
            tokenHash,
          },
        });
  
      // Never revoke a family based on unverified
      // or mismatched token claims.
      if (
        !existingToken ||
        existingToken.id !== claims.jti ||
        existingToken.userId !== claims.sub ||
        existingToken.familyId !== claims.sid ||
        existingToken.expiresAt.getTime() !==
          claims.exp * 1000
      ) {
        return {
          type: "INVALID",
        };
      }
  
      // Check database expiration in addition to
      // JWT signature and expiration verification.
      if (
        existingToken.expiresAt.getTime() <=
        currentTime.getTime()
      ) {
        return {
          type: "INVALID",
        };
      }
  
      // Detect reuse of an already rotated token.
      if (existingToken.revokedAt !== null) {
        if (
          existingToken.revocationReason ===
          "ROTATED"
        ) {
          await revokeTokenFamily(tx, {
            userId: existingToken.userId,
  
            familyId: existingToken.familyId,
  
            revokedAt: currentTime,
  
            reason: "REUSE_DETECTED",
          });
  
          // Return instead of throwing so that
          // the family revocation gets committed.
          return {
            type: "REUSE_DETECTED",
          };
        }
  
        return {
          type: "INVALID",
        };
      }
  
      // Retrieve the current account information.
      const user = await tx.user.findUnique({
        where: {
          id: existingToken.userId,
        },
  
        select: publicUserSelect,
      });
  
      if (!user || user.status !== "ACTIVE") {
        await revokeTokenFamily(tx, {
          userId: existingToken.userId,
  
          familyId: existingToken.familyId,
  
          revokedAt: currentTime,
  
          reason: "ACCOUNT_DISABLED",
        });
  
        return {
          type: "INVALID",
        };
      }
  
      // Atomically claim and revoke the old token.
      const revoked =
        await tx.refreshToken.updateMany({
          where: {
            id: existingToken.id,
  
            userId: existingToken.userId,
  
            familyId: existingToken.familyId,
  
            tokenHash,
  
            revokedAt: null,
  
            expiresAt: {
              gt: currentTime,
            },
          },
  
          data: {
            revokedAt: currentTime,
  
            revocationReason: "ROTATED",
  
            lastUsedAt: currentTime,
          },
        });
  
      if (revoked.count !== 1) {
        // The token changed concurrently.
        // Roll back and retry in a fresh transaction.
        throw new RotationConflict(
          "Concurrent refresh token modification"
        );
      }
  
      // Create the new access and refresh tokens.
      const tokens = tokenIssuer(
        user.id,
        {
          issuedAt: currentTime,
  
          familyId: existingToken.familyId,
  
          refreshExpiresAt:
            existingToken.expiresAt,
        }
      );
  
      // Persist the replacement token's hash.
      await tx.refreshToken.create({
        data: {
          id: tokens.refreshTokenId,
  
          userId: user.id,
  
          familyId: existingToken.familyId,
  
          tokenHash: tokenHasher(
            tokens.refreshToken
          ),
  
          expiresAt: tokens.refreshExpiresAt,
        },
      });
  
      // Link the old token to the replacement.
      // The replacement must exist before setting
      // this foreign key.
      await tx.refreshToken.update({
        where: {
          id: existingToken.id,
        },
  
        data: {
          replacedByTokenId:
            tokens.refreshTokenId,
        },
      });
  
      return {
        type: "SUCCESS",
  
        data: {
          user,
  
          accessToken: tokens.accessToken,
  
          refreshToken: tokens.refreshToken,
  
          accessExpiresInSeconds:
            tokens.accessExpiresInSeconds,
  
          refreshExpiresAt:
            tokens.refreshExpiresAt,
        },
      };
    }
  
    async function refreshSession(refreshToken) {
      let claims;
  
      // Verify the signature, expiration, issuer,
      // audience and refresh token type.
      try {
        claims = tokenVerifier(refreshToken);
      } catch (error) {
        if (error?.statusCode === 401) {
          throw invalidRefreshToken();
        }
  
        throw error;
      }
  
      const tokenHash =
        tokenHasher(refreshToken);
  
      // Retry database serialization conflicts
      // using a new transaction.
      for (
        let attempt = 1;
        attempt <= MAX_TRANSACTION_ATTEMPTS;
        attempt += 1
      ) {
        try {
          const outcome =
            await db.$transaction(
              (tx) =>
                rotateToken(tx, {
                  claims,
                  tokenHash,
                }),
  
              {
                isolationLevel: "Serializable",
              }
            );
  
          // Transaction has committed at this point.
          if (outcome.type !== "SUCCESS") {
            throw invalidRefreshToken();
          }
  
          return outcome.data;
        } catch (error) {
          if (!canRetryTransaction(error)) {
            throw error;
          }
  
          if (
            attempt === MAX_TRANSACTION_ATTEMPTS
          ) {
            throw new AppError(
              "Session refresh temporarily unavailable",
              503,
              "REFRESH_BUSY"
            );
          }
  
          await delay(attempt * 10);
        }
      }
    }
  
    return Object.freeze({
      refreshSession,
    });
  }
  
  // Production service instance.
  const refreshService =
    createRefreshService();
  
  export const refreshSession =
    refreshService.refreshSession;