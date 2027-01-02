import {
    setTimeout as delay,
  } from "node:timers/promises";
  
  import prisma from "../config/prisma.js";
  
  import AppError from "../utils/AppError.js";
  
  import {
    verifyRefreshToken,
    hashRefreshToken,
  } from "./token.service.js";
  
  const MAX_TRANSACTION_ATTEMPTS = 3;
  
  function invalidRefreshToken() {
    return new AppError(
      "Invalid or expired refresh token",
      401,
      "INVALID_REFRESH_TOKEN"
    );
  }
  
  export function createLogoutService({
    db = prisma,
  
    tokenVerifier = verifyRefreshToken,
  
    tokenHasher = hashRefreshToken,
  
    now = () => new Date(),
  } = {}) {
    function readVerifiedClaims(token) {
      try {
        return tokenVerifier(token);
      } catch (error) {
        if (error?.statusCode === 401) {
          return null;
        }
  
        throw error;
      }
    }
  
    async function runTransaction(callback) {
      for (
        let attempt = 1;
        attempt <= MAX_TRANSACTION_ATTEMPTS;
        attempt += 1
      ) {
        try {
          return await db.$transaction(
            callback,
  
            {
              isolationLevel: "Serializable",
            }
          );
        } catch (error) {
          // Retry only known transaction conflicts.
          if (error?.code !== "P2034") {
            throw error;
          }
  
          if (
            attempt === MAX_TRANSACTION_ATTEMPTS
          ) {
            throw new AppError(
              "Session revocation temporarily unavailable",
              503,
              "LOGOUT_BUSY"
            );
          }
  
          await delay(attempt * 10);
        }
      }
    }
  
    async function findMatchingToken(
      tx,
      claims,
      tokenHash,
      currentTime
    ) {
      const token =
        await tx.refreshToken.findUnique({
          where: {
            tokenHash,
          },
        });
  
      if (
        !token ||
        token.id !== claims.jti ||
        token.userId !== claims.sub ||
        token.familyId !== claims.sid ||
        token.expiresAt.getTime() !==
          claims.exp * 1000 ||
        token.expiresAt.getTime() <=
          currentTime.getTime()
      ) {
        return null;
      }
  
      return token;
    }
  
    /*
     * Logout from the current session only.
     */
    async function logoutSession(refreshToken) {
      const claims =
        readVerifiedClaims(refreshToken);
  
      // Logout is idempotent.
      // Missing or invalid tokens are a no-op.
      if (!claims) {
        return;
      }
  
      const tokenHash =
        tokenHasher(refreshToken);
  
      await runTransaction(async (tx) => {
        const currentTime = now();
  
        const token =
          await findMatchingToken(
            tx,
  
            claims,
  
            tokenHash,
  
            currentTime
          );
  
        if (!token) {
          return;
        }
  
        // A rotated token may terminate its own
        // family, but other revoked tokens
        // are treated as already logged out.
        if (
          token.revokedAt !== null &&
          token.revocationReason !== "ROTATED"
        ) {
          return;
        }
  
        // Revoke every active refresh token
        // within this specific session family.
        await tx.refreshToken.updateMany({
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
        });
      });
    }
  
    /*
     * Logout from all active user sessions.
     */
    async function logoutAllSessions(
      refreshToken
    ) {
      const claims =
        readVerifiedClaims(refreshToken);
  
      // Account-wide logout requires a currently
      // valid authentication credential.
      if (!claims) {
        throw invalidRefreshToken();
      }
  
      const tokenHash =
        tokenHasher(refreshToken);
  
      const authorized =
        await runTransaction(async (tx) => {
          const currentTime = now();
  
          const token =
            await findMatchingToken(
              tx,
  
              claims,
  
              tokenHash,
  
              currentTime
            );
  
          // Previously rotated or revoked tokens
          // cannot authorize account-wide logout.
          if (
            !token ||
            token.revokedAt !== null
          ) {
            return false;
          }
  
          const user =
            await tx.user.findUnique({
              where: {
                id: token.userId,
              },
  
              select: {
                id: true,
  
                status: true,
              },
            });
  
          if (
            !user ||
            user.status !== "ACTIVE"
          ) {
            return false;
          }
  
          // No familyId filter:
          // revoke all active sessions for this user.
          await tx.refreshToken.updateMany({
            where: {
              userId: user.id,
  
              revokedAt: null,
  
              expiresAt: {
                gt: currentTime,
              },
            },
  
            data: {
              revokedAt: currentTime,
  
              revocationReason: "LOGOUT",
            },
          });
  
          return true;
        });
  
      if (!authorized) {
        throw invalidRefreshToken();
      }
    }
  
    return Object.freeze({
      logoutSession,
      logoutAllSessions,
    });
  }
  
  const logoutService =
    createLogoutService();
  
  export const logoutSession =
    logoutService.logoutSession;
  
  export const logoutAllSessions =
    logoutService.logoutAllSessions;