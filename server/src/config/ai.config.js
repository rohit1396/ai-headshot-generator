
import "dotenv/config";

function positiveInteger(value, fallback, name) {
  const parsed = Number(value ?? fallback);

  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new Error(`Invalid configuration: ${name}`);
  }

  return parsed;
}

const aiConfig = Object.freeze({
  provider: process.env.AI_PROVIDER || "mock",

  model:
    process.env.AI_MODEL ||
    "blackforestlabs/flux-3/klein/edit-image",

  falKey: process.env.FAL_KEY || "",

  promptVersion: "1.0.0",

  outputCount: positiveInteger(
    process.env.AI_OUTPUT_COUNT,
    1,
    "AI_OUTPUT_COUNT"
  ),

  requestTimeoutMs: positiveInteger(
    process.env.AI_REQUEST_TIMEOUT_MS,
    120000,
    "AI_REQUEST_TIMEOUT_MS"
  ),

  storageTimeoutMs: positiveInteger(
    process.env.AI_STORAGE_TIMEOUT_MS,
    60000,
    "AI_STORAGE_TIMEOUT_MS"
  ),

  generationEnabled:
    process.env.GENERATION_ENABLED === "true",
});

if (!["mock", "fal"].includes(aiConfig.provider)) {
  throw new Error("Unsupported AI_PROVIDER.");
}

if (aiConfig.provider === "fal" && !aiConfig.falKey) {
  throw new Error(
    "FAL_KEY is required when AI_PROVIDER=fal."
  );
}

if (aiConfig.outputCount !== 1) {
  throw new Error(
    "Only one generated image is currently supported."
  );
}

export default aiConfig;
