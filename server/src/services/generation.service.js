
import { randomUUID } from "node:crypto";

import {
  performance,
} from "node:perf_hooks";

import aiConfig from "../config/ai.config.js";

import {
  buildHeadshotPrompt,
} from "./prompt.service.js";

import {
  getOriginalImage,
  storeGeneratedImage,
} from "./cloudinary.service.js";

import {
  createProvider,
} from "../providers/provider.factory.js";

export async function generateHeadshot(
  { publicId, preferences },

  dependencies = {}
) {
  const generationId = randomUUID();

  const startedAt = performance.now();

  const resolveOriginal =
    dependencies.getOriginalImage ??
    getOriginalImage;

  const saveGenerated =
    dependencies.storeGeneratedImage ??
    storeGeneratedImage;

  const provider =
    dependencies.provider ??
    createProvider();

  // Step 1: Build and validate the prompt.
  const specification =
    buildHeadshotPrompt(preferences);

  // Step 2: Resolve the reference image.
  const original = await resolveOriginal(publicId);

  // Step 3: Generate the headshot.
  const inferenceStartedAt = performance.now();

  const generated = await provider.generate({
    referenceImage: original.imageUrl,

    prompt: specification.prompt,

    width: specification.width,
    height: specification.height,

    aspectRatio: specification.aspectRatio,
  });

  const inferenceDurationMs = Math.round(
    performance.now() - inferenceStartedAt
  );

  // Step 4: Persist real AI output.
  // Mock mode avoids duplicate Cloudinary uploads.
  let storedImage;

  if (generated.isMock) {
    storedImage = {
      publicId: original.publicId,
      imageUrl: original.imageUrl,
      width: original.width,
      height: original.height,
      format: original.format,
    };
  } else {
    storedImage = await saveGenerated(
      generated.imageUrl
    );
  }

  // Step 5: Return a normalized result.
  return {
    generationId,

    status: "completed",

    provider: generated.provider,
    model: generated.model,

    providerRequestId: generated.requestId,

    isMock: generated.isMock,

    original,

    generated: storedImage,

    preferences: specification.preferences,

    promptVersion: aiConfig.promptVersion,

    aspectRatio: specification.aspectRatio,

    seed: generated.seed,

    inferenceDurationMs,

    totalDurationMs: Math.round(
      performance.now() - startedAt
    ),

    createdAt: new Date().toISOString(),
  };
}
