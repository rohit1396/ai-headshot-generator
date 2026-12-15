
import aiConfig from "../config/ai.config.js";

import {
  generateHeadshot,
} from "../services/generation.service.js";

let generationInProgress = false;

export async function createGeneration(
  req,
  res,
  next
) {
  if (!aiConfig.generationEnabled) {
    return res.status(503).json({
      success: false,
      code: "GENERATION_DISABLED",
      message: "Image generation is disabled.",
    });
  }

  if (generationInProgress) {
    return res.status(429).json({
      success: false,
      code: "GENERATION_BUSY",
      message:
        "Another generation is in progress.",
    });
  }

  const {
    publicId,
    preferences,
  } = req.body ?? {};

  if (
    typeof publicId !== "string" ||
    publicId.trim().length === 0 ||
    publicId.length > 255
  ) {
    return res.status(400).json({
      success: false,
      code: "INVALID_PUBLIC_ID",
      message:
        "A valid Cloudinary publicId is required.",
    });
  }

  generationInProgress = true;

  try {
    const result = await generateHeadshot({
      publicId: publicId.trim(),

      preferences:
        preferences === undefined
          ? {}
          : preferences,
    });

    return res.status(201).json({
      success: true,

      message: result.isMock
        ? "Mock generation completed."
        : "Headshot generated successfully.",

      data: result,
    });

  } catch (error) {
    next(error);

  } finally {
    generationInProgress = false;
  }
}
