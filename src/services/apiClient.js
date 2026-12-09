
import axios from "axios";
import env from "../config/env";

const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: env.requestTimeout,

  headers: {
    Accept: "application/json",
  },

  withCredentials: false,
});

export default apiClient;
