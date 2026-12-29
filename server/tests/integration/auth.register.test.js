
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
  
  import {
    verifyPassword,
  } from "../../src/services/password.service.js";
  
  const testId = randomUUID();
  
  const testEmail =
    `registration-${testId}@example.com`;
  
  const password =
    "A fictional integration test password";
  
  let safeTestDatabase = false;
  
  before(async () => {
    await prisma.$connect();
  
    // Verify the actual connected database.
    const result = await prisma.$queryRaw`
      SELECT current_database() AS database
    `;
  
    assert.equal(
      result[0].database,
      "headshot_ai_test",
      "Integration tests must use the test database"
    );
  
    safeTestDatabase = true;
  });
  
  after(async () => {
    try {
      if (safeTestDatabase) {
        // Remove only records created by this test.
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
  
  test("registers a user and stores a secure password hash", async () => {
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Integration Test User",
        email: testEmail.toUpperCase(),
        password,
      });
  
    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
  
    const user = response.body.data.user;
  
    assert.equal(user.email, testEmail);
    assert.equal(user.role, "USER");
    assert.equal(user.status, "ACTIVE");
  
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
          email: testEmail,
        },
      });
  
    assert.ok(storedUser);
  
    assert.notEqual(
      storedUser.passwordHash,
      password
    );
  
    assert.ok(
      storedUser.passwordHash.startsWith(
        "$argon2id$"
      )
    );
  
    assert.equal(
      await verifyPassword(
        password,
        storedUser.passwordHash
      ),
      true
    );
  
    // Verify normalized duplicate email rejection.
    const duplicateResponse = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Duplicate User",
        email: `  ${testEmail.toUpperCase()}  `,
        password,
      });
  
    assert.equal(
      duplicateResponse.status,
      409
    );
  });
  
  test("rejects invalid email addresses", async () => {
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Test User",
        email: "invalid-email",
        password,
      });
  
    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
  });
  
  test("rejects attempts to assign an admin role", async () => {
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Test User",
        email: testEmail,
        password,
        role: "ADMIN",
      });
  
    assert.equal(response.status, 400);
  });
  
  test("rejects weak passwords", async () => {
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Test User",
        email: testEmail,
        password: "short123",
      });
  
    assert.equal(response.status, 400);
  });
  
  test("enforces the registration rate limit", async () => {
    // Previous tests made five requests.
    // The sixth should be rejected.
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Test User",
        email: testEmail,
        password,
      });
  
    assert.equal(response.status, 429);
  });
  