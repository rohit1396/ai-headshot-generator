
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
  
  import {
    hashPassword,
    verifyPassword,
  } from "../../src/services/password.service.js";
  
  const testEmail =
    `login-${randomUUID()}@example.com`;
  
  const password =
    "A fictional integration test password";
  
  let safeTestDatabase = false;
  let userId;
  let failedLoginResponse;
  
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
  
    const passwordHash =
      await hashPassword(password);
  
    const user = await prisma.user.create({
      data: {
        name: "Login Integration Test",
        email: testEmail,
        passwordHash,
      },
      select: {
        id: true,
      },
    });
  
    userId = user.id;
  });
  
  after(async () => {
    try {
      if (safeTestDatabase) {
        await prisma.user.deleteMany({
          where: {
            email: testEmail,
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
  
  test("logs in with valid normalized credentials", async () => {
    const response = await login({
      email: `  ${testEmail.toUpperCase()}  `,
      password,
    });
  
    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
  
    const user = response.body.data.user;
  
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
  
    const storedUser =
      await prisma.user.findUnique({
        where: {
          id: userId,
        },
      });
  
    assert.ok(storedUser.lastLoginAt);
  });
  
  test("rejects incorrect passwords without updating lastLoginAt", async () => {
    const beforeLogin =
      await prisma.user.findUnique({
        where: {
          id: userId,
        },
      });
  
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
      await prisma.user.findUnique({
        where: {
          id: userId,
        },
      });
  
    assert.equal(
      afterLogin.lastLoginAt.getTime(),
      beforeLogin.lastLoginAt.getTime()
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
  });
  
  test("rejects suspended and disabled accounts", async () => {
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
      }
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
  
    const response = await login({
      email: testEmail,
      password,
    });
  
    assert.equal(response.status, 200);
  
    const updatedUser =
      await prisma.user.findUnique({
        where: {
          id: userId,
        },
      });
  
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
  });
  
  test("rejects malformed login input", async () => {
    const response = await login({
      email: "invalid-email",
      password,
    });
  
    assert.equal(response.status, 400);
  });
  
  test("enforces login rate limiting", async () => {
    // Previous tests made seven login requests.
    // Three more requests reach the limit of ten.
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
  