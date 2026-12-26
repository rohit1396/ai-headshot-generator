
import app from "./app.js";
import env from "./config/env.js";

import {
  connectDatabase,
  disconnectDatabase,
} from "./services/database.service.js";

const host =
  env.nodeEnv === "production"
    ? "0.0.0.0"
    : "127.0.0.1";

const SHUTDOWN_TIMEOUT_MS = 30_000;

let server = null;
let isShuttingDown = false;

// Start the application.
async function startServer() {
  try {
    console.log("Starting HeadshotAI API...");

    // Verify database connectivity before accepting requests.
    await connectDatabase();

    // Prevent startup if shutdown was requested while connecting.
    if (isShuttingDown) {
      return;
    }

    server = app.listen(env.port, host, () => {
      console.log(
        `HeadshotAI API running on http://${host}:${env.port}`
      );

      console.log(`Environment: ${env.nodeEnv}`);

      console.log(
        `Health check: http://localhost:${env.port}/api/v1/health`
      );
    });

    server.on("error", (error) => {
      console.error(
        "HTTP server error:",
        error.message
      );

      void shutdown("HTTP_SERVER_ERROR", 1);
    });
  } catch (error) {
    console.error(
      "Application startup failed:",
      error.message
    );

    await shutdown("STARTUP_FAILURE", 1);
  }
}

// Gracefully shut down application resources.
async function shutdown(signal, exitCode = 0) {
  // Prevent duplicate shutdown execution.
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  console.log(
    `${signal} received. Shutting down...`
  );

  // Prevent shutdown from hanging indefinitely.
  const forceShutdown = setTimeout(() => {
    console.error("Graceful shutdown timed out.");

    server?.closeAllConnections();

    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);

  try {
    // Stop accepting requests and drain active requests.
    if (server?.listening) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }

          resolve();
        });
      });

      console.log("HTTP server closed.");
    }
  } catch (error) {
    console.error(
      "HTTP shutdown error:",
      error.message
    );

    exitCode = 1;
  } finally {
    try {
      // Release Prisma database connections.
      await disconnectDatabase();
    } catch (error) {
      console.error(
        "Database shutdown error:",
        error.message
      );

      exitCode = 1;
    }

    clearTimeout(forceShutdown);

    console.log("Application shutdown complete.");

    process.exit(exitCode);
  }
}

// Handle operating system termination signals.
process.once("SIGTERM", () => {
  void shutdown("SIGTERM");
});

process.once("SIGINT", () => {
  void shutdown("SIGINT");
});

// Start the application.
await startServer();
