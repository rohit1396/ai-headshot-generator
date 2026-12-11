
const aiConfig = Object.freeze({
    provider: process.env.AI_PROVIDER || "mock",
  
    model:
      process.env.AI_MODEL ||
      "blackforestlabs/flux-3/klein/edit-image",
  
    promptVersion: "1.0.0",
  
    outputCount: 1,
  
    requestTimeoutMs: 120000,
  });
  
  export default aiConfig;
  