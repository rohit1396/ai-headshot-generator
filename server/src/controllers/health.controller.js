
import cloudinary from "../config/cloudinary.js";
import AppError from "../utils/AppError.js";
import {
  checkDatabaseHealth,
} from "../services/database.service.js";

export function healthCheck(req, res) {
  return res.status(200).json({
    success: true,
    message: "HeadshotAI API is running",
    data: {
      status: "healthy",
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
}

export async function cloudinaryHealthCheck(req, res) {
  try {
    const result = await cloudinary.api.ping();

    if (result.status !== "ok") {
      throw new Error("Cloudinary is unavailable");
    }

    return res.status(200).json({
      success: true,
      message: "Cloudinary connection successful",
      data: {
        status: "connected",
      },
    });
  } catch (error) {
    console.error(
      "Cloudinary health check failed:",
      error.message
    );

    throw new AppError(
      "Cloudinary connection unavailable",
      503
    );
  }
}


export async function getReadiness(req, res) {
  const database = await checkDatabaseHealth();

  const isReady = database.status === "healthy";

  return res.status(isReady ? 200 : 503).json({
    success: isReady,

    status: isReady
      ? "ready"
      : "not_ready",

    timestamp: new Date().toISOString(),

    services: {
      database,
    },
  });
}
