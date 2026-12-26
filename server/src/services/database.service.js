
import prisma from "../config/prisma.js";

export async function connectDatabase() {
  await prisma.$connect();

  // Verify that PostgreSQL can execute queries.
  await prisma.$queryRaw`SELECT 1`;

  console.log("PostgreSQL database connected.");
}

export async function disconnectDatabase() {
  await prisma.$disconnect();

  console.log("PostgreSQL database disconnected.");
}

export async function checkDatabaseHealth() {
  const startedAt = performance.now();

  try {
    await prisma.$queryRaw`SELECT 1`;

    return {
      status: "healthy",
      latencyMs: Math.round(
        performance.now() - startedAt
      ),
    };
  } catch {
    return {
      status: "unavailable",
    };
  }
}
