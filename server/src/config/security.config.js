
import "./env.js";

function positiveInteger(name, fallback) {
  const value = Number(
    process.env[name] ?? fallback
  );

  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(
      `Invalid security configuration: ${name}`
    );
  }

  return value;
}

const jpegQuality = positiveInteger(
  "IMAGE_JPEG_QUALITY",
  90
);

if (jpegQuality > 100) {
  throw new Error(
    "IMAGE_JPEG_QUALITY must be between 1 and 100"
  );
}

const securityConfig = {
  jsonLimit:
    process.env.API_JSON_LIMIT || "100kb",

  rateLimits: {
    api: {
      windowMs: positiveInteger(
        "API_RATE_LIMIT_WINDOW_MS",
        15 * 60 * 1000
      ),
      max: positiveInteger(
        "API_RATE_LIMIT_MAX",
        100
      ),
    },

    upload: {
      windowMs: positiveInteger(
        "UPLOAD_RATE_LIMIT_WINDOW_MS",
        15 * 60 * 1000
      ),
      max: positiveInteger(
        "UPLOAD_RATE_LIMIT_MAX",
        10
      ),
    },

    generation: {
      windowMs: positiveInteger(
        "GENERATION_RATE_LIMIT_WINDOW_MS",
        60 * 60 * 1000
      ),
      max: positiveInteger(
        "GENERATION_RATE_LIMIT_MAX",
        5
      ),
    },
  },

  image: {
    maxPixels: positiveInteger(
      "MAX_IMAGE_PIXELS",
      25000000
    ),

    minWidth: positiveInteger(
      "MIN_IMAGE_WIDTH",
      256
    ),

    minHeight: positiveInteger(
      "MIN_IMAGE_HEIGHT",
      256
    ),

    jpegQuality,

    allowedFormats: [
      "jpeg",
      "png",
      "webp",
    ],
  },
};

export default securityConfig;
