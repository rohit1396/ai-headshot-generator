
import {
    randomUUID,
    randomBytes,
    createHash,
  } from "node:crypto";
  
  import assert from "node:assert/strict";
  
  import prisma from "../src/config/prisma.js";
  
  const testEmail =
    `auth-test-${randomUUID()}@example.invalid`;
  
  let testUserId = null;
  
  function createTestTokenHash() {
    return createHash("sha256")
      .update(randomBytes(32))
      .digest("hex");
  }
  
  async function testAuthModels() {
    try {
      await prisma.$connect();
  
      console.log("Database connected.");
  
      // 1. Create temporary test user.
      const user = await prisma.user.create({
        data: {
          name: "Database Test User",
          email: testEmail,
  
          // Test placeholder only.
          // Real Argon2id hashing comes next.
          passwordHash: "TEST_ONLY_NOT_A_REAL_HASH",
        },
      });
  
      testUserId = user.id;
  
      assert.equal(user.role, "USER");
      assert.equal(user.status, "ACTIVE");
      assert.ok(user.id);
  
      console.log("PASS: User creation and defaults");
  
      // 2. Verify unique email constraint.
      await assert.rejects(
        () =>
          prisma.user.create({
            data: {
              name: "Duplicate Test User",
              email: testEmail,
              passwordHash: "TEST_ONLY",
            },
          }),
        (error) => error.code === "P2002"
      );
  
      console.log("PASS: Duplicate email rejected");
  
      // 3. Create refresh token.
      const expiresAt = new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000
      );
  
      const token = await prisma.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash: createTestTokenHash(),
          expiresAt,
          userAgent: "Database Test Script",
        },
      });
  
      assert.equal(token.userId, user.id);
      assert.equal(token.revokedAt, null);
      assert.ok(token.familyId);
  
      console.log("PASS: Refresh token creation");
  
      // 4. Verify unique token hash constraint.
      await assert.rejects(
        () =>
          prisma.refreshToken.create({
            data: {
              userId: user.id,
              tokenHash: token.tokenHash,
              expiresAt,
            },
          }),
        (error) => error.code === "P2002"
      );
  
      console.log("PASS: Duplicate token hash rejected");
  
      // 5. Verify foreign key constraint.
      await assert.rejects(
        () =>
          prisma.refreshToken.create({
            data: {
              userId: randomUUID(),
              tokenHash: createTestTokenHash(),
              expiresAt,
            },
          }),
        (error) => error.code === "P2003"
      );
  
      console.log("PASS: Invalid user reference rejected");
  
      // 6. Retrieve user and related refresh tokens.
      const userWithTokens =
        await prisma.user.findUnique({
          where: {
            id: user.id,
          },
  
          select: {
            id: true,
            email: true,
            role: true,
            refreshTokens: {
              select: {
                id: true,
                familyId: true,
              },
            },
          },
        });
  
      assert.equal(
        userWithTokens.refreshTokens.length,
        1
      );
  
      console.log("PASS: User-token relationship");
  
      // 7. Verify token rotation relationship.
      const replacementToken =
        await prisma.$transaction(async (tx) => {
          const replacement =
            await tx.refreshToken.create({
              data: {
                userId: user.id,
                tokenHash: createTestTokenHash(),
                familyId: token.familyId,
                expiresAt,
              },
            });
  
          await tx.refreshToken.update({
            where: {
              id: token.id,
            },
  
            data: {
              revokedAt: new Date(),
              revocationReason: "ROTATED",
              replacedByTokenId: replacement.id,
            },
          });
  
          return replacement;
        });
  
      const rotatedToken =
        await prisma.refreshToken.findUnique({
          where: {
            id: token.id,
          },
  
          include: {
            replacedByToken: true,
          },
        });
  
      assert.equal(
        rotatedToken.revocationReason,
        "ROTATED"
      );
  
      assert.equal(
        rotatedToken.replacedByToken.id,
        replacementToken.id
      );
  
      assert.equal(
        replacementToken.familyId,
        token.familyId
      );
  
      console.log("PASS: Token rotation relationship");
  
      // 8. Verify cascading deletion.
      await prisma.user.delete({
        where: {
          id: user.id,
        },
      });
  
      const remainingTokens =
        await prisma.refreshToken.count({
          where: {
            userId: user.id,
          },
        });
  
      assert.equal(remainingTokens, 0);
  
      testUserId = null;
  
      console.log("PASS: Cascading deletion");
  
      console.log(
        "\nAll authentication database tests passed."
      );
    } catch (error) {
      console.error(
        "Database model test failed:",
        error
      );
  
      process.exitCode = 1;
    } finally {
      try {
        if (testUserId) {
          await prisma.user.deleteMany({
            where: {
              id: testUserId,
            },
          });
        }
      } catch (error) {
        console.error("Test cleanup failed:", error);
  
        process.exitCode = 1;
      } finally {
        await prisma.$disconnect();
      }
    }
  }
  
  await testAuthModels();
  