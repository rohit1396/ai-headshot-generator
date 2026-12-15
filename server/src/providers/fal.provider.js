
import { fal } from "@fal-ai/client";

import aiConfig from "../config/ai.config.js";

import {
  withTimeout,
} from "../utils/withTimeout.js";

function providerError(message, statusCode, code) {
  const error = new Error(message);

  error.statusCode = statusCode;
  error.code = code;

  return error;
}

export class FalProvider {
  constructor() {
    fal.config({
      credentials: aiConfig.falKey,
    });

    this.model = aiConfig.model;
  }

  async generate({
    referenceImage,
    prompt,
    width,
    height,
  }) {
    try {
      const result = await withTimeout(
        () =>
          fal.subscribe(this.model, {
            input: {
              prompt:
                "Use the first reference image " +
                "as the identity reference.\n\n" +
                prompt,

              image_urls: [referenceImage],

              image_size: {
                width,
                height,
              },

              num_images: aiConfig.outputCount,

              output_format: "jpeg",

              enable_safety_checker: true,

              enable_prompt_expansion: false,
            },

            logs: false,
          }),

        aiConfig.requestTimeoutMs,

        "AI generation exceeded the time limit."
      );

      if (
        result.data?.has_nsfw_concepts?.some(Boolean)
      ) {
        throw providerError(
          "The generated image did not pass safety checks.",
          422,
          "GENERATION_SAFETY_REJECTED"
        );
      }

      const image = result.data?.images?.[0];

      if (!image?.url) {
        throw providerError(
          "AI provider returned no generated image.",
          502,
          "EMPTY_GENERATION_RESULT"
        );
      }

      const outputUrl = new URL(image.url);

      if (outputUrl.protocol !== "https:") {
        throw providerError(
          "AI provider returned an invalid image URL.",
          502,
          "INVALID_GENERATION_RESULT"
        );
      }

      return {
        provider: "fal",
        model: this.model,

        requestId: result.requestId ?? null,

        imageUrl: image.url,

        width: image.width ?? null,
        height: image.height ?? null,

        seed: result.data.seed ?? null,

        isMock: false,
      };

    } catch (error) {
      if (error.code === "OPERATION_TIMEOUT") {
        throw error;
      }

      if (error.code && error.statusCode) {
        throw error;
      }

      const status = Number(
        error.status ?? error.statusCode
      );

      if (status === 401 || status === 403) {
        throw providerError(
          "AI provider authentication failed.",
          503,
          "AI_AUTHENTICATION_FAILED"
        );
      }

      if (status === 402) {
        throw providerError(
          "AI generation is temporarily unavailable.",
          503,
          "AI_INSUFFICIENT_CREDITS"
        );
      }

      if (status === 429) {
        throw providerError(
          "AI provider is currently busy. Try again later.",
          503,
          "AI_RATE_LIMIT"
        );
      }

      if (status === 400 || status === 422) {
        throw providerError(
          "AI provider could not process the supplied image.",
          422,
          "AI_INVALID_INPUT"
        );
      }

      throw providerError(
        "AI image generation failed.",
        502,
        "AI_GENERATION_FAILED"
      );
    }
  }
}
