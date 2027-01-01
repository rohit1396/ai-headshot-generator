import env from "./env.js";

function readSecret(name) {
  const value = process.env[name];

  if (
    typeof value !== "string" ||
    !/^[a-fA-F0-9]{64}$/.test(value)
  ) {
    throw new Error(
      `${name} must contain 64 hexadecimal characters`
    );
  }

  return value.toLowerCase();
}

function readDuration(name, fallback, min, max) {
  const value = Number(
    process.env[name] ?? fallback
  );

  if (
    !Number.isSafeInteger(value) ||
    value < min ||
    value > max
  ) {
    throw new Error(
      `Invalid ${name} configuration`
    );
  }

  return value;
}

const accessSecret = readSecret(
  "JWT_ACCESS_SECRET"
);

const refreshSecret = readSecret(
  "JWT_REFRESH_SECRET"
);

if (accessSecret === refreshSecret) {
  throw new Error(
    "JWT access and refresh secrets must be different"
  );
}

const accessTtlSeconds = readDuration(
  "JWT_ACCESS_TTL_SECONDS",
  900,
  60,
  3600
);

const refreshTtlSeconds = readDuration(
  "JWT_REFRESH_TTL_SECONDS",
  604800,
  3600,
  2592000
);

if (refreshTtlSeconds <= accessTtlSeconds) {
  throw new Error(
    "Refresh token lifetime must exceed access token lifetime"
  );
}

const jwtConfig = Object.freeze({
  algorithm: "HS256",

  issuer: "headshot-ai",

  accessAudience: "headshot-ai-api",
  refreshAudience: "headshot-ai-refresh",

  accessSecret,
  refreshSecret,

  accessTtlSeconds,
  refreshTtlSeconds,

  refreshCookieName: "headshot_refresh",

  cookieSecure: env.nodeEnv === "production",

  cookieSameSite: "lax",

  cookiePath: "/api/v1/auth",
});

export default jwtConfig;