
import {
    professionPresets,
    outfitPresets,
    backgroundPresets,
    lightingPresets,
    aspectRatioPresets,
    defaultPreferences,
  } from "../constants/headshotPresets.js";
  
  const allowedPreferences = {
    profession: professionPresets,
    outfit: outfitPresets,
    background: backgroundPresets,
    lighting: lightingPresets,
    aspectRatio: aspectRatioPresets,
  };
  
  function validationError(message) {
    const error = new Error(message);
  
    error.statusCode = 400;
    error.code = "INVALID_PREFERENCES";
  
    return error;
  }
  
  export function validateGenerationPreferences(
    preferences
  ) {
    if (
      !preferences ||
      typeof preferences !== "object" ||
      Array.isArray(preferences)
    ) {
      throw validationError(
        "Generation preferences must be an object."
      );
    }
  
    for (const key of Object.keys(preferences)) {
      if (!Object.hasOwn(allowedPreferences, key)) {
        throw validationError(
          `Unknown preference: ${key}`
        );
      }
    }
  
    const validated = {};
  
    for (const [key, options] of Object.entries(
      allowedPreferences
    )) {
      const value = Object.hasOwn(preferences, key)
        ? preferences[key]
        : defaultPreferences[key];
  
      if (
        typeof value !== "string" ||
        !Object.hasOwn(options, value)
      ) {
        throw validationError(
          `Invalid ${key}. Allowed values: ${
            Object.keys(options).join(", ")
          }`
        );
      }
  
      validated[key] = value;
    }
  
    return validated;
  }
  