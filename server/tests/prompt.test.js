
import test from "node:test";
import assert from "node:assert/strict";

import {
  buildHeadshotPrompt,
} from "../src/services/prompt.service.js";

import {
  validateGenerationPreferences,
} from "../src/validators/generation.validator.js";

const validPreferences = {
  profession: "engineer",
  background: "gray",
  outfit: "smart-casual",
  lighting: "soft-studio",
  aspectRatio: "1:1",
};

test("generates a professional headshot prompt", () => {
  const result = buildHeadshotPrompt(
    validPreferences
  );

  assert.ok(result.prompt.length > 0);

  assert.match(
    result.prompt,
    /technology professional portrait/
  );

  assert.equal(result.width, 1024);
  assert.equal(result.height, 1024);
});

test("includes identity preservation instructions", () => {
  const result = buildHeadshotPrompt(
    validPreferences
  );

  assert.match(
    result.prompt,
    /facial identity/
  );

  assert.match(
    result.prompt,
    /same person/
  );
});

test("generates the correct portrait dimensions", () => {
  const result = buildHeadshotPrompt({
    ...validPreferences,
    aspectRatio: "4:5",
  });

  assert.equal(result.width, 896);
  assert.equal(result.height, 1120);
});

test("rejects unsupported professions", () => {
  assert.throws(
    () => buildHeadshotPrompt({
      ...validPreferences,
      profession: "astronaut",
    }),
    { statusCode: 400 }
  );
});

test("rejects unsupported aspect ratios", () => {
  assert.throws(
    () => buildHeadshotPrompt({
      ...validPreferences,
      aspectRatio: "100:1",
    }),
    { statusCode: 400 }
  );
});

test("rejects unexpected preference fields", () => {
  assert.throws(
    () => validateGenerationPreferences({
      ...validPreferences,
      customPrompt: "Unexpected instruction",
    }),
    { statusCode: 400 }
  );
});

test("applies defaults to missing preferences", () => {
  const result = buildHeadshotPrompt({});

  assert.equal(
    result.preferences.profession,
    "linkedin"
  );

  assert.equal(
    result.preferences.outfit,
    "business-casual"
  );
});

test("rejects null preferences", () => {
  assert.throws(
    () => buildHeadshotPrompt(null),
    { statusCode: 400 }
  );
});

test("rejects explicitly null option values", () => {
  assert.throws(
    () => buildHeadshotPrompt({
      ...validPreferences,
      outfit: null,
    }),
    { statusCode: 400 }
  );
});

test("does not mutate the original preferences", () => {
  const original = { ...validPreferences };

  buildHeadshotPrompt(original);

  assert.deepEqual(original, validPreferences);
});

test("produces deterministic prompts", () => {
  const first = buildHeadshotPrompt(validPreferences);
  const second = buildHeadshotPrompt(validPreferences);

  assert.deepEqual(first, second);
});

test("includes the prompt version", () => {
  const result = buildHeadshotPrompt(validPreferences);

  assert.equal(result.promptVersion, "1.0.0");
});
