
import { randomUUID } from "node:crypto";

import cloudinary from "../config/cloudinary.js";
import AppError from "../utils/AppError.js";

import aiConfig from "../config/ai.config.js";

export function uploadImage(
  buffer,
  options = {}
) {
  return new Promise((resolve, reject) => {
    const uploadStream =
      cloudinary.uploader.upload_stream(
        {
          resource_type: "image",
          folder: "headshot-ai/testing",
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

export async function getOriginalImage(publicId) {
  try {
    const asset = await cloudinary.api.resource(
      publicId,
      {
        resource_type: "image",
        type: "upload",
      }
    );

    const assetFolder =
    asset.asset_folder ?? asset.folder ?? "";

    if (assetFolder !== "headshot-ai/originals") {
      const error = new Error(
        "The requested image is not an original upload."
      );

      error.statusCode = 403;
      error.code = "INVALID_REFERENCE_ASSET";

      throw error;
    }

    if (
      !asset.secure_url ||
      !["jpg", "jpeg", "png", "webp"].includes(
        asset.format
      )
    ) {
      const error = new Error(
        "The reference image is not supported."
      );

      error.statusCode = 422;
      error.code = "INVALID_REFERENCE_IMAGE";

      throw error;
    }

    return {
      publicId: asset.public_id,
      imageUrl: asset.secure_url,
      width: asset.width,
      height: asset.height,
      format: asset.format,
    };

  } 
  catch (error) {
    console.error("Cloudinary resource lookup:", {
      publicId,
      message: error.message || error.error?.message,
      httpCode: error.http_code || error.error?.http_code,
    });
  
    if (error.statusCode) {
      throw error;
    }
  
    const httpCode = Number(
      error.http_code ?? error.error?.http_code
    );
  
    if (httpCode === 404) {
      const notFound = new Error(
        "Original image was not found."
      );
  
      notFound.statusCode = 404;
      notFound.code = "REFERENCE_NOT_FOUND";
  
      throw notFound;
    }
  
    const storageError = new Error(
      "Unable to retrieve the original image."
    );
  
    storageError.statusCode = 502;
    storageError.code = "REFERENCE_LOOKUP_FAILED";
  
    throw storageError;
  }
  
}

export async function storeGeneratedImage(imageUrl) {
  try {
    const asset = await cloudinary.uploader.upload(
      imageUrl,
      {
        resource_type: "image",

        folder: "headshot-ai/generated",

        public_id: `generated-${randomUUID()}`,

        overwrite: false,

        format: "jpg",

        tags: [
          "headshot-ai",
          "ai-generated",
        ],

        timeout: aiConfig.storageTimeoutMs,
      }
    );

    return {
      publicId: asset.public_id,
      assetId: asset.asset_id,

      imageUrl: asset.secure_url,

      width: asset.width,
      height: asset.height,

      format: asset.format,
      bytes: asset.bytes,
    };

  } catch {
    const error = new Error(
      "The generated image could not be stored."
    );

    error.statusCode = 502;
    error.code = "GENERATED_IMAGE_STORAGE_FAILED";

    throw error;
  }
}
