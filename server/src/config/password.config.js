
import argon2 from "argon2";

export const passwordPolicy = Object.freeze({
  minLength: 15,
  maxLength: 128,
  maxBytes: 512,
});

export const argon2Options = Object.freeze({
  type: argon2.argon2id,

  // Memory cost is specified in KiB.
  memoryCost: 64 * 1024,

  // Number of iterations.
  timeCost: 3,

  // Number of parallel lanes.
  parallelism: 1,

  // Output hash length in bytes.
  hashLength: 32,

  // Argon2 version 1.3.
  version: 0x13,
});
