
import { randomUUID } from "node:crypto";

import {
  setTimeout as delay,
} from "node:timers/promises";

export class MockProvider {
  async generate({ referenceImage }) {
    await delay(1500);

    return {
      provider: "mock",
      model: "mock-headshot-v1",

      requestId: randomUUID(),

      imageUrl: referenceImage,

      width: null,
      height: null,

      seed: null,

      isMock: true,
    };
  }
}
