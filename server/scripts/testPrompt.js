
import "dotenv/config";

import {
  buildHeadshotPrompt,
} from "../src/services/prompt.service.js";

try {
  const preferences = {
    profession: process.argv[2] || "engineer",
    background: process.argv[3] || "gray",
    outfit: process.argv[4] || "smart-casual",
    lighting: process.argv[5] || "soft-studio",
    aspectRatio: process.argv[6] || "1:1",
  };

  const result = buildHeadshotPrompt(preferences);

  console.log("\n=== HEADSHOT AI PROMPT ===\n");

  console.log(result.prompt);

  console.log("\n=== GENERATION METADATA ===\n");

  console.log({
    preferences: result.preferences,
    aspectRatio: result.aspectRatio,
    width: result.width,
    height: result.height,
    promptVersion: result.promptVersion,
  });

} catch (error) {
  console.error(
    "Prompt generation failed:",
    error.message
  );

  process.exitCode = 1;
}
