
import axios from "axios";
import apiClient from "./apiClient";

const GENERATION_TIMEOUT_MS = 210000;

export async function generateHeadshot(
  generationRequest,
  { signal } = {}
) {
  const { publicId, preferences } =
    generationRequest ?? {};

  if (
    typeof publicId !== "string" ||
    !publicId.trim()
  ) {
    throw new Error(
      "An uploaded image is required."
    );
  }

  if (!preferences?.profession) {
    throw new Error(
      "Please select a profession."
    );
  }

  const response = await apiClient.post(
    "/generations",
    {
      publicId: publicId.trim(),
      preferences,
    },
    {
      signal,
      timeout: GENERATION_TIMEOUT_MS,
    }
  );

  const payload = response.data;

  if (
    !payload?.success ||
    !payload?.data?.generated?.imageUrl ||
    !payload?.data?.original?.imageUrl
  ) {
    const error = new Error(
      "The server returned an invalid generation result."
    );

    error.code = "INVALID_GENERATION_RESPONSE";

    throw error;
  }

  return {
    ...payload.data,
  
    preferences:
      payload.data.preferences ?? { ...preferences },
  };
}

export function isGenerationCancelled(error) {
  return (
    axios.isCancel(error) ||
    error?.code === "ERR_CANCELED" ||
    error?.name === "AbortError" ||
    error?.name === "CanceledError"
  );
}
