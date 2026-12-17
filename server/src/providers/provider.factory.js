
import aiConfig from "../config/ai.config.js";

import {
  FalProvider,
} from "./fal.provider.js";

import {
  MockProvider,
} from "./mock.provider.js";

export function createProvider(
  providerName = aiConfig.provider
) {
  switch (providerName) {
    case "fal":
      return new FalProvider();

    case "mock":
      return new MockProvider();

    default:
      throw new Error(
        `Unsupported AI provider: ${providerName}`
      );
  }
}
