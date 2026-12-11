
import aiConfig from "../config/ai.config.js";

import {
  professionPresets,
  outfitPresets,
  backgroundPresets,
  lightingPresets,
  aspectRatioPresets,
} from "../constants/headshotPresets.js";

import {
  validateGenerationPreferences,
} from "../validators/generation.validator.js";

const identityInstructions = [
  "Use the supplied reference photograph as the",
  "source of the person's facial identity.",
  "Preserve recognizable facial structure,",
  "eye shape, nose, jawline, skin tone,",
  "approximate age, hair and natural features.",
  "Keep existing facial hair and eyewear",
  "where visible in the reference.",
  "The result must depict the same person,",
  "not a newly invented individual.",
].join(" ");

const compositionInstructions = [
  "Create a centered head-and-shoulders portrait.",
  "Use an eye-level camera perspective.",
  "Keep the face clearly visible and in sharp focus.",
  "Maintain realistic anatomy and natural proportions.",
  "Use a natural, relaxed professional expression.",
  "Leave appropriate space around the head.",
].join(" ");

const qualityInstructions = [
  "Photorealistic professional studio photography.",
  "Natural skin texture and realistic details.",
  "Balanced exposure and accurate colors.",
  "Subtle depth of field and clean composition.",
  "Avoid excessive retouching, plastic-looking skin,",
  "distorted facial features, artificial eyes,",
  "watermarks, text, logos and visual artifacts.",
].join(" ");

export function buildHeadshotPrompt(
  rawPreferences
) {
  const preferences =
    validateGenerationPreferences(rawPreferences);

  const {
    profession,
    outfit,
    background,
    lighting,
    aspectRatio,
  } = preferences;

  const dimensions = aspectRatioPresets[aspectRatio];

  const sections = [
    "TASK:",
    "Transform the reference photograph into a " +
      "realistic professional headshot.",

    "IDENTITY:",
    identityInstructions,

    "PROFESSIONAL STYLE:",
    professionPresets[profession],

    "CLOTHING:",
    outfitPresets[outfit],

    "BACKGROUND:",
    backgroundPresets[background],

    "LIGHTING:",
    lightingPresets[lighting],

    "COMPOSITION:",
    compositionInstructions,

    "IMAGE QUALITY:",
    qualityInstructions,

    "OUTPUT:",
    `Create one portrait with a ${aspectRatio} ` +
      "aspect ratio.",
  ];

  const prompt = sections.join("\n\n");

  return {
    prompt,
    preferences,
    aspectRatio,

    width: dimensions.width,
    height: dimensions.height,

    promptVersion: aiConfig.promptVersion,
  };
}
