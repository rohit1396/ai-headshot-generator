
import "dotenv/config";

import {
  performance,
} from "node:perf_hooks";

import aiConfig from "../src/config/ai.config.js";

import {
  FalProvider,
} from "../src/providers/fal.provider.js";

import {
  buildHeadshotPrompt,
} from "../src/services/prompt.service.js";

async function main() {
  const referenceImage = process.argv[2];

  if (!referenceImage) {
    throw new Error(
      'Usage: node scripts/testFal.js "IMAGE_URL"'
    );
  }

  if (
    !aiConfig.falKey ||
    aiConfig.falKey === "your_actual_fal_api_key" ||
    aiConfig.falKey === "PASTE_YOUR_REAL_KEY_HERE"
  ) {
    throw new Error(
      "Please configure a valid FAL_KEY in server/.env"
    );
  }

  const url = new URL(referenceImage);

  if (
    url.protocol !== "https:" ||
    url.hostname !== "res.cloudinary.com"
  ) {
    throw new Error(
      "Use an HTTPS Cloudinary image URL."
    );
  }

  const specification = buildHeadshotPrompt({
    profession: "engineer",
    outfit: "smart-casual",
    background: "gray",
    lighting: "soft-studio",
    aspectRatio: "1:1",
  });

  const provider = new FalProvider();

  console.log("Starting real AI generation...");
  console.log("Model:", aiConfig.model);

  const startedAt = performance.now();

  const result = await provider.generate({
    referenceImage,

    prompt: specification.prompt,

    width: specification.width,
    height: specification.height,
  });

  console.log("\nGeneration successful!");

  console.log({
    ...result,

    durationSeconds: (
      (performance.now() - startedAt) / 1000
    ).toFixed(2),
  });
}

main().catch((error) => {
  console.error(
    "Generation failed:",
    error.code || "",
    error.message
  );

  process.exitCode = 1;
});
