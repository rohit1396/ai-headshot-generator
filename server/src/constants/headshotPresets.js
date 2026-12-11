
export const professionPresets = Object.freeze({
    linkedin:
      "A polished, approachable professional portrait " +
      "suitable for LinkedIn and professional networking.",
  
    engineer:
      "A modern technology professional portrait " +
      "with a confident, approachable appearance.",
  
    doctor:
      "A clean, trustworthy healthcare-themed " +
      "professional portrait.",
  
    executive:
      "A refined corporate leadership portrait " +
      "with a confident and composed expression.",
  
    lawyer:
      "A sophisticated legal-industry portrait " +
      "with a composed, professional appearance.",
  
    creative:
      "A contemporary creative-industry portrait " +
      "with an approachable and expressive appearance.",
  });
  
  export const outfitPresets = Object.freeze({
    "business-casual":
      "A neat collared shirt with a professional blazer.",
  
    "formal-suit":
      "A well-tailored formal business suit " +
      "with a clean, coordinated shirt.",
  
    "smart-casual":
      "A premium, understated smart-casual shirt " +
      "with clean professional styling.",
  
    "medical-coat":
      "A clean white medical-style coat over " +
      "professional clothing, without credentials or badges.",
  });
  
  export const backgroundPresets = Object.freeze({
    gray:
      "A seamless neutral gray studio background.",
  
    white:
      "A clean white studio background.",
  
    black:
      "An elegant matte black studio background.",
  
    blue:
      "A muted professional blue studio background.",
  
    beige:
      "A warm neutral beige studio background.",
  });
  
  export const lightingPresets = Object.freeze({
    "soft-studio":
      "Soft diffused studio lighting with gentle " +
      "shadows and natural facial highlights.",
  
    natural:
      "Balanced natural window lighting with " +
      "realistic skin tones.",
  
    corporate:
      "Professional corporate portrait lighting " +
      "with balanced exposure and subtle fill light.",
  
    dramatic:
      "Controlled directional studio lighting " +
      "with tasteful contrast and visible facial details.",
  });
  
  export const aspectRatioPresets = Object.freeze({
    "1:1": Object.freeze({
      width: 1024,
      height: 1024,
    }),
  
    "3:4": Object.freeze({
      width: 768,
      height: 1024,
    }),
  
    "4:5": Object.freeze({
      width: 896,
      height: 1120,
    }),
  });
  
  export const defaultPreferences = Object.freeze({
    profession: "linkedin",
    background: "gray",
    outfit: "business-casual",
    lighting: "soft-studio",
    aspectRatio: "1:1",
  });
  