
import test from "node:test";
import assert from "node:assert/strict";

import {
  generateHeadshot,
} from "../src/services/generation.service.js";

import {
  createProvider,
} from "../src/providers/provider.factory.js";

import {
  withTimeout,
} from "../src/utils/withTimeout.js";

const request = {
  publicId: "original-test-image",

  preferences: {
    profession: "engineer",
    outfit: "smart-casual",
    background: "gray",
    lighting: "soft-studio",
    aspectRatio: "1:1",
  },
};

const original = {
  publicId: request.publicId,
  imageUrl: "https://example.com/original.jpg",
  width: 800,
  height: 1000,
  format: "jpg",
};

const stored = {
  publicId: "generated-test-image",
  imageUrl: "https://example.com/generated.jpg",
  width: 1024,
  height: 1024,
  format: "jpg",
};

function createDependencies() {
  return {
    getOriginalImage: async () => original,

    storeGeneratedImage: async () => stored,

    provider: {
      generate: async () => ({
        provider: "fal",
        model: "test-model",
        requestId: "test-request-id",
        imageUrl: "https://example.com/output.jpg",
        seed: 123,
        isMock: false,
      }),
    },
  };
}

test("generates and stores a real provider result", async () => {
  const result = await generateHeadshot(
    request,
    createDependencies()
  );

  assert.equal(result.status, "completed");
  assert.equal(result.provider, "fal");
  assert.equal(result.isMock, false);

  assert.equal(
    result.generated.publicId,
    stored.publicId
  );
});

test("passes prompt and dimensions to provider", async () => {
  const dependencies = createDependencies();

  let receivedInput;

  const originalGenerate =
    dependencies.provider.generate;

  dependencies.provider.generate = async (input) => {
    receivedInput = input;

    return originalGenerate(input);
  };

  await generateHeadshot(request, dependencies);

  assert.equal(receivedInput.width, 1024);
  assert.equal(receivedInput.height, 1024);

  assert.equal(
    receivedInput.referenceImage,
    original.imageUrl
  );

  assert.match(
    receivedInput.prompt,
    /facial identity/
  );
});

test("mock generation skips generated image storage", async () => {
  const dependencies = createDependencies();

  let storageCalled = false;

  dependencies.provider.generate = async () => ({
    provider: "mock",
    model: "mock-headshot-v1",
    requestId: "mock-request",
    imageUrl: original.imageUrl,
    seed: null,
    isMock: true,
  });

  dependencies.storeGeneratedImage = async () => {
    storageCalled = true;

    return stored;
  };

  const result = await generateHeadshot(
    request,
    dependencies
  );

  assert.equal(result.isMock, true);
  assert.equal(storageCalled, false);

  assert.equal(
    result.generated.imageUrl,
    original.imageUrl
  );
});

test("invalid preferences prevent provider execution", async () => {
  const dependencies = createDependencies();

  let providerCalled = false;

  dependencies.provider.generate = async () => {
    providerCalled = true;
  };

  await assert.rejects(
    () => generateHeadshot(
      {
        ...request,
        preferences: {
          profession: "invalid-profession",
        },
      },
      dependencies
    ),
    { statusCode: 400 }
  );

  assert.equal(providerCalled, false);
});

test("provider failure prevents Cloudinary storage", async () => {
  const dependencies = createDependencies();

  let storageCalled = false;

  dependencies.provider.generate = async () => {
    throw new Error("Provider unavailable");
  };

  dependencies.storeGeneratedImage = async () => {
    storageCalled = true;

    return stored;
  };

  await assert.rejects(
    () => generateHeadshot(request, dependencies),
    /Provider unavailable/
  );

  assert.equal(storageCalled, false);
});

test("storage failure is propagated", async () => {
  const dependencies = createDependencies();

  dependencies.storeGeneratedImage = async () => {
    throw new Error("Storage unavailable");
  };

  await assert.rejects(
    () => generateHeadshot(request, dependencies),
    /Storage unavailable/
  );
});

test("factory creates a mock provider", () => {
  const provider = createProvider("mock");

  assert.equal(
    typeof provider.generate,
    "function"
  );
});

test("factory rejects unsupported providers", () => {
  assert.throws(
    () => createProvider("invalid-provider"),
    /Unsupported AI provider/
  );
});

test("timeout utility returns successful result", async () => {
  const result = await withTimeout(
    async () => "completed",
    1000
  );

  assert.equal(result, "completed");
});

test("timeout utility rejects slow operations", async () => {
  await assert.rejects(
    () => withTimeout(
      () => new Promise(() => {}),
      20
    ),
    {
      statusCode: 504,
      code: "OPERATION_TIMEOUT",
    }
  );
});
