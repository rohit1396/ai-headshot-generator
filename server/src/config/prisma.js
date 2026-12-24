import env from "./env.js";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from
  "../generated/prisma/client.ts";

const adapter = new PrismaPg({
  connectionString: env.database.url,
  max: 10,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
});

const prisma = new PrismaClient({
  adapter,

  log:
    env.nodeEnv === "development"
      ? ["warn", "error"]
      : ["error"],
});

export default prisma;