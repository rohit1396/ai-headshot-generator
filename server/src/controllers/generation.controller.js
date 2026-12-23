
import aiConfig from "../config/ai.config.js";

import AppError from "../utils/AppError.js";

import {
  generateHeadshot,
} from "../services/generation.service.js";

let generationInProgress = false;

export async function createGeneration(
  req,
  res,
  next
) {
  try {
    // 1. Check whether generation is enabled.
    if (!aiConfig.generationEnabled) {
      throw new AppError(
        "Image generation is disabled.",
        503,
        "GENERATION_DISABLED"
      );
    }

    // 2. Validate the request body.
    if (
      !req.body ||
      typeof req.body !== "object" ||
      Array.isArray(req.body)
    ) {
      throw new AppError(
        "Invalid generation request.",
        400,
        "INVALID_REQUEST_BODY"
      );
    }

    const {
      publicId,
      preferences,
    } = req.body;

    // 3. Validate Cloudinary publicId.
    if (
      typeof publicId !== "string" ||
      publicId.trim().length === 0 ||
      publicId.length > 255
    ) {
      throw new AppError(
        "A valid Cloudinary publicId is required.",
        400,
        "INVALID_PUBLIC_ID"
      );
    }

    // 4. Validate preferences structure.
    if (
      preferences !== undefined &&
      (
        preferences === null ||
        typeof preferences !== "object" ||
        Array.isArray(preferences)
      )
    ) {
      throw new AppError(
        "Invalid headshot preferences.",
        400,
        "INVALID_PREFERENCES"
      );
    }

    // 5. Prevent simultaneous generation.
    if (generationInProgress) {
      throw new AppError(
        "Another generation is in progress.",
        429,
        "GENERATION_BUSY"
      );
    }

    // 6. Acquire generation lock.
    generationInProgress = true;

    try {
      // 7. Generate the headshot.
      const result = await generateHeadshot({
        publicId: publicId.trim(),

        preferences: preferences ?? {},
      });

      // 8. Return the generation result.
      return res.status(201).json({
        success: true,

        message: result.isMock
          ? "Mock generation completed."
          : "Headshot generated successfully.",

        data: result,
      });

    } finally {
      // 9. Always release the acquired lock.
      generationInProgress = false;
    }

  } catch (error) {
    return next(error);
  }
}
