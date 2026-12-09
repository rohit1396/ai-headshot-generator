
import axios from "axios";

export function isRequestCancelled(error) {
  return (
    axios.isCancel(error) ||
    error?.code === "ERR_CANCELED" ||
    error?.name === "AbortError"
  );
}

export function getApiErrorMessage(error) {
  if (isRequestCancelled(error)) {
    return "Upload cancelled.";
  }

  if (!axios.isAxiosError(error)) {
    return error?.message ||
      "Something went wrong.";
  }

  if (
    error.code === "ECONNABORTED" ||
    error.code === "ETIMEDOUT"
  ) {
    return "The request timed out. Please try again.";
  }

  if (!error.response) {
    return (
      "Unable to connect to the server. " +
      "Check your connection and try again."
    );
  }

  const status = error.response.status;

  switch (status) {
    case 400:
      return "Invalid image upload.";

    case 403:
      return "This request is not permitted.";

    case 404:
      return "The upload service is unavailable.";

    case 413:
      return "Image exceeds the maximum allowed size.";

    case 415:
      return "Only valid JPG, PNG and WebP images are allowed.";

    case 429:
      return "Too many upload requests. Please try again later.";

    case 502:
    case 503:
      return "Cloud storage is temporarily unavailable.";

    default:
      return "Upload failed. Please try again.";
  }
}
