
import { randomUUID } from "node:crypto";

import cloudinary from "../config/cloudinary.js";
import AppError from "../utils/AppError.js";

export function uploadImage(
  buffer,
  options = {}
) {
  return new Promise((resolve, reject) => {
    const uploadStream =
      cloudinary.uploader.upload_stream(
        {
          resource_type: "image",
          asset_folder: "headshot-ai/testing",
          public_id: randomUUID(),
          overwrite: false,
          timeout: 30000,
          tags: ["headshot-ai", "testing"],
          ...options,
        },
        (error, result) => {
          if (error || !result) {
            console.error(
              "Cloudinary upload error:",
              error?.message
            );

            return reject(
              new AppError(
                "Failed to upload image to cloud storage",
                502
              )
            );
          }

          resolve({
            assetId: result.asset_id,
            publicId: result.public_id,
            imageUrl: result.secure_url,
            width: result.width,
            height: result.height,
            format: result.format,
            bytes: result.bytes,
          });
        }
      );

    uploadStream.on("error", () => {
      reject(
        new AppError("Image upload stream failed", 502)
      );
    });

    uploadStream.end(buffer);
  });
}

export async function deleteImage(publicId) {
  try {
    return await cloudinary.uploader.destroy(
      publicId,
      {
        resource_type: "image",
        invalidate: true,
      }
    );
  } catch (error) {
    console.error(
      "Cloudinary deletion error:",
      error.message
    );

    throw new AppError(
      "Failed to delete image from cloud storage",
      502
    );
  }
}

export function getOptimizedImageUrl(publicId) {
  return cloudinary.url(publicId, {
    secure: true,

    transformation: [
      {
        width: 400,
        height: 400,
        crop: "fill",
        gravity: "auto",
      },
      {
        quality: "auto",
        fetch_format: "auto",
      },
    ],
  });
}
