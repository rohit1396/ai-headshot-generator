
import test from "node:test";
import assert from "node:assert/strict";

import argon2 from "argon2";

import {
  hashPassword,
  verifyPassword,
  needsPasswordRehash,
  verifyAndRehashPassword,
} from "../../src/services/password.service.js";

import {
  argon2Options,
} from "../../src/config/password.config.js";

const TEST_PASSWORD =
  "Example password for testing only";

test("generates an Argon2id password hash", async () => {
  const hash = await hashPassword(
    TEST_PASSWORD
  );

  assert.ok(
    hash.startsWith("$argon2id$")
  );

  assert.notEqual(hash, TEST_PASSWORD);
});

test("uses our configured Argon2 parameters", async () => {
  const hash = await hashPassword(
    TEST_PASSWORD
  );

  assert.ok(
    hash.includes(
      `$m=${argon2Options.memoryCost},` +
      `t=${argon2Options.timeCost},` +
      `p=${argon2Options.parallelism}$`
    )
  );
});

test("verifies the correct password", async () => {
  const hash = await hashPassword(
    TEST_PASSWORD
  );

  const isValid = await verifyPassword(
    TEST_PASSWORD,
    hash
  );

  assert.equal(isValid, true);
});

test("rejects an incorrect password", async () => {
  const hash = await hashPassword(
    TEST_PASSWORD
  );

  const isValid = await verifyPassword(
    "Incorrect example password",
    hash
  );

  assert.equal(isValid, false);
});

test("generates unique hashes for identical passwords", async () => {
  const firstHash = await hashPassword(
    TEST_PASSWORD
  );

  const secondHash = await hashPassword(
    TEST_PASSWORD
  );

  assert.notEqual(firstHash, secondHash);

  assert.equal(
    await verifyPassword(TEST_PASSWORD, firstHash),
    true
  );

  assert.equal(
    await verifyPassword(TEST_PASSWORD, secondHash),
    true
  );
});

test("rejects an invalid new password", async () => {
  await assert.rejects(
    () => hashPassword("short"),
    /at least 15 characters/
  );
});

test("rejects an invalid stored hash", async () => {
  await assert.rejects(
    () =>
      verifyPassword(
        TEST_PASSWORD,
        "invalid-hash"
      ),
    /Invalid stored password hash/
  );
});

test("rejects a malformed Argon2id hash", async () => {
  await assert.rejects(
    () =>
      verifyPassword(
        TEST_PASSWORD,
        "$argon2id$invalid"
      )
  );
});

test("preserves leading and trailing password spaces", async () => {
  const password =
    "  An example password  ";

  const hash = await hashPassword(password);

  assert.equal(
    await verifyPassword(password, hash),
    true
  );

  assert.equal(
    await verifyPassword(password.trim(), hash),
    false
  );
});

test("current hashes do not require rehashing", async () => {
  const hash = await hashPassword(
    TEST_PASSWORD
  );

  assert.equal(
    needsPasswordRehash(hash),
    false
  );
});

test("detects outdated hashing parameters", async () => {
  const oldHash = await argon2.hash(
    TEST_PASSWORD,
    {
      ...argon2Options,
      memoryCost: 19 * 1024,
      timeCost: 2,
    }
  );

  assert.equal(
    needsPasswordRehash(oldHash),
    true
  );
});

test("upgrades an outdated hash after verification", async () => {
  const oldHash = await argon2.hash(
    TEST_PASSWORD,
    {
      ...argon2Options,
      memoryCost: 19 * 1024,
      timeCost: 2,
    }
  );

  const result =
    await verifyAndRehashPassword(
      TEST_PASSWORD,
      oldHash
    );

  assert.equal(result.isValid, true);

  assert.ok(result.newHash);

  assert.notEqual(
    result.newHash,
    oldHash
  );

  assert.equal(
    needsPasswordRehash(result.newHash),
    false
  );

  assert.equal(
    await verifyPassword(
      TEST_PASSWORD,
      result.newHash
    ),
    true
  );
});

test("does not rehash an incorrect password", async () => {
  const hash = await hashPassword(
    TEST_PASSWORD
  );

  const result =
    await verifyAndRehashPassword(
      "Wrong password",
      hash
    );

  assert.deepEqual(result, {
    isValid: false,
    newHash: null,
  });
});

test("does not rehash a current valid password", async () => {
  const hash = await hashPassword(
    TEST_PASSWORD
  );

  const result =
    await verifyAndRehashPassword(
      TEST_PASSWORD,
      hash
    );

  assert.deepEqual(result, {
    isValid: true,
    newHash: null,
  });
});

test("can upgrade a valid legacy short password", async () => {
  const legacyPassword = "old123";

  const oldHash = await argon2.hash(
    legacyPassword,
    {
      ...argon2Options,
      memoryCost: 19 * 1024,
      timeCost: 2,
    }
  );

  const result =
    await verifyAndRehashPassword(
      legacyPassword,
      oldHash
    );

  assert.equal(result.isValid, true);
  assert.ok(result.newHash);

  assert.equal(
    await verifyPassword(
      legacyPassword,
      result.newHash
    ),
    true
  );
});
