
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL;

if (!apiBaseUrl) {
  throw new Error(
    "VITE_API_BASE_URL is not configured"
  );
}

const env = Object.freeze({
  apiBaseUrl: apiBaseUrl.replace(/\/+$/, ""),
  requestTimeout: 60000,
  maxFileSize: 10 * 1024 * 1024,
});

export default env;
