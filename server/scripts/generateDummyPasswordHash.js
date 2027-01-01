import { randomBytes } from "node:crypto";

import {
  hashPassword,
} from "../src/services/password.service.js";

async function generateDummyPasswordHash() {
  try {
    const dummyPassword = randomBytes(32)
      .toString("hex");

    const dummyHash = await hashPassword(
      dummyPassword
    );

    console.log(
      `AUTH_DUMMY_PASSWORD_HASH='${dummyHash}'`
    );
  } catch (error) {
    console.error(
      "Failed to generate dummy password hash:",
      error.message
    );

    process.exitCode = 1;
  }
}

generateDummyPasswordHash();
