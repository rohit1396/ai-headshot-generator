import prisma from "../src/config/prisma.js";

async function testDatabase() {
  try {
    console.log("Connecting to PostgreSQL...");

    await prisma.$connect();

    const result = await prisma.$queryRaw`
      SELECT
        current_database() AS database,
        current_user AS username,
        version() AS version
    `;

    console.log("Database connection successful!");

    console.table(result);
  } catch (error) {
    console.error(
      "Database connection failed:",
      error.message
    );

    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

testDatabase();