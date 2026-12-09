
import app from "./app.js";
import env from "./config/env.js";

const host =
  env.nodeEnv === "production"
    ? "0.0.0.0"
    : "127.0.0.1";

const server = app.listen(env.port, host, () => {
  console.log(
    `HeadshotAI API running on http://${host}:${env.port}`
  );

  console.log(`Environment: ${env.nodeEnv}`);

  console.log(
    `Health check: http://localhost:${env.port}/api/v1/health`
  );
});

server.on("error", (error) => {
  console.error("Server startup failed:", error.message);
  process.exitCode = 1;
});

function shutdown(signal) {
  console.log(`${signal} received. Shutting down...`);

  const forceShutdown = setTimeout(() => {
    process.exit(1);
  }, 10000);

  forceShutdown.unref();

  server.close((error) => {
    clearTimeout(forceShutdown);

    if (error) {
      console.error("Shutdown error:", error.message);
      process.exit(1);
    }

    console.log("HTTP server closed");
    process.exit(0);
  });
}

process.once("SIGTERM", () => shutdown("SIGTERM"));
process.once("SIGINT", () => shutdown("SIGINT"));
