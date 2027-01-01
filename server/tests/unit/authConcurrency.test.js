
import test from "node:test";
import assert from "node:assert/strict";

import {
  createAuthConcurrencyLimiter,
} from "../../src/middleware/authConcurrency.middleware.js";

test("shares authentication capacity across requests", () => {
  const limiter =
    createAuthConcurrencyLimiter(2);

  const registrationRequest = {};
  const loginRequest = {};
  const thirdRequest = {};

  let accepted = 0;

  limiter(registrationRequest, {}, (error) => {
    assert.equal(error, undefined);
    accepted += 1;
  });

  limiter(loginRequest, {}, (error) => {
    assert.equal(error, undefined);
    accepted += 1;
  });

  limiter(thirdRequest, {}, (error) => {
    assert.equal(error.statusCode, 503);
  });

  assert.equal(accepted, 2);

  registrationRequest.releaseAuthSlot();

  limiter(thirdRequest, {}, (error) => {
    assert.equal(error, undefined);
    accepted += 1;
  });

  assert.equal(accepted, 3);

  loginRequest.releaseAuthSlot();
  thirdRequest.releaseAuthSlot();
});

test("releases each slot only once", () => {
  const limiter =
    createAuthConcurrencyLimiter(1);

  const firstRequest = {};

  limiter(firstRequest, {}, (error) => {
    assert.equal(error, undefined);
  });

  firstRequest.releaseAuthSlot();
  firstRequest.releaseAuthSlot();

  const secondRequest = {};

  limiter(secondRequest, {}, (error) => {
    assert.equal(error, undefined);
  });

  limiter({}, {}, (error) => {
    assert.equal(error.statusCode, 503);
  });

  secondRequest.releaseAuthSlot();
});

test("rejects invalid concurrency configuration", () => {
  assert.throws(
    () => createAuthConcurrencyLimiter(0)
  );

  assert.throws(
    () => createAuthConcurrencyLimiter(-1)
  );

  assert.throws(
    () => createAuthConcurrencyLimiter(1.5)
  );
});
