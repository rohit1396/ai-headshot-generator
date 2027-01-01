
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

dotenv.config({
  path: fileURLToPath(
    new URL("../../.env", import.meta.url)
  ),
});

const requiredVariables = [
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
  "DATABASE_URL",
];

for (const variable of requiredVariables) {
  if (!process.env[variable]) {
    throw new Error(
      `Missing environment variable: ${variable}`
    );
  }
}

const port = Number(process.env.PORT || 5000);
const maxFileSizeMB = Number(
  process.env.MAX_FILE_SIZE_MB || 10
);

if (
  !Number.isInteger(port) ||
  port < 1 ||
  port > 65535
) {
  throw new Error("Invalid PORT configuration");
}

if (
  !Number.isFinite(maxFileSizeMB) ||
  maxFileSizeMB <= 0 ||
  maxFileSizeMB > 10
) {
  throw new Error("Invalid MAX_FILE_SIZE_MB");
}

const nodeEnv = process.env.NODE_ENV || "development";

if (!["development", "production", "test"].includes(nodeEnv)) {
  throw new Error("Invalid NODE_ENV configuration");
}


const databaseUrl = process.env.DATABASE_URL;

try {
  const parsedUrl = new URL(databaseUrl);

  if (
    !["postgresql:", "postgres:"].includes(
      parsedUrl.protocol
    )
  ) {
    throw new Error("Invalid database protocol");
  }

  if (!parsedUrl.hostname || parsedUrl.pathname === "/") {
    throw new Error("Invalid database connection");
  }
} catch {
  throw new Error("Invalid DATABASE_URL configuration");
}

const authDummyPasswordHash =
  process.env.AUTH_DUMMY_PASSWORD_HASH;

if (
  !authDummyPasswordHash ||
  !authDummyPasswordHash.startsWith("$argon2id$")
) {
  throw new Error(
    "Missing or invalid AUTH_DUMMY_PASSWORD_HASH"
  );
}


const env = Object.freeze({
  nodeEnv,
  port,

  clientUrls: (
    process.env.CLIENT_URL || "http://localhost:5173"
  )
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean),

  maxFileSize: maxFileSizeMB * 1024 * 1024,

  enableTestUploads:
    nodeEnv === "development" &&
    process.env.ENABLE_TEST_UPLOADS === "true",

  database: Object.freeze({
    url: databaseUrl,
  }),

  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },
  
  auth: Object.freeze({
    dummyPasswordHash: authDummyPasswordHash,
  }),
});

export default env;
