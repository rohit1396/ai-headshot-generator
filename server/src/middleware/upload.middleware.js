
import multer from "multer";
import sharp from "sharp";

import { fileTypeFromBuffer } from "file-type";

import env from "../config/env.js";

import securityConfig from
  "../config/security.config.js";

import AppError from "../utils/AppError.js";

const allowedMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const storage = multer.memoryStorage();

const upload = multer({
  storage,

  limits: {
    fileSize: env.maxFileSize,
    files: 1,
    fields: 5,
    parts: 6,
    fieldSize: 4096,
  },

  fileFilter: (req, file, callback) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      return callback(
        new AppError(
          "Only JPG, PNG and WebP images are allowed",
          415
        )
      );
    }

    callback(null, true);
  },
});

export async function validateImage(
  req,
  res,
  next
) {
  try {
    // 1. Ensure an image was uploaded.
    if (!req.file || !req.file.size) {
      throw new AppError(
        "An image is required",
        400
      );
    }

    // 2. Detect actual file type.
    const detectedType = await fileTypeFromBuffer(
      req.file.buffer
    );

    if (
      !detectedType ||
      !allowedMimeTypes.includes(detectedType.mime)
    ) {
      throw new AppError(
        "Invalid or unsupported image content",
        415
      );
    }

    // 3. Verify declared MIME type.
    if (detectedType.mime !== req.file.mimetype) {
      throw new AppError(
        "Image content does not match its declared type",
        415
      );
    }

    let sanitizedImage;

    try {
      // 4. Initialize image decoder.
      const image = sharp(req.file.buffer, {
        limitInputPixels:
          securityConfig.image.maxPixels,

        failOn: "warning",
      });

      // 5. Read image metadata.
      const metadata = await image.metadata();

      // 6. Validate actual image format.
      if (
        !securityConfig.image.allowedFormats.includes(
          metadata.format
        )
      ) {
        throw new AppError(
          "Unsupported image format",
          415
        );
      }

      // 7. Validate image dimensions.
      if (
        !metadata.width ||
        !metadata.height ||
        metadata.width <
          securityConfig.image.minWidth ||
        metadata.height <
          securityConfig.image.minHeight
      ) {
        throw new AppError(
          `Image must be at least ${
            securityConfig.image.minWidth
          } × ${
            securityConfig.image.minHeight
          } pixels`,
          400
        );
      }

      // 8. Reject oversized decoded images.
      if (
        metadata.width * metadata.height >
        securityConfig.image.maxPixels
      ) {
        throw new AppError(
          "Image resolution is too large",
          400
        );
      }

      // 9. Reject animated images.
      if ((metadata.pages || 1) > 1) {
        throw new AppError(
          "Animated images are not supported",
          400
        );
      }

      // 10. Sanitize and normalize the image.
      sanitizedImage = await image
        .rotate()
        .flatten({
          background: "#ffffff",
        })
        .jpeg({
          quality:
            securityConfig.image.jpegQuality,
        })
        .toBuffer({
          resolveWithObject: true,
        });

    } catch (error) {
      if (error.isOperational) {
        throw error;
      }

      throw new AppError(
        "Image is corrupted or cannot be processed",
        400
      );
    }

    // 11. Check sanitized output size.
    if (
      sanitizedImage.data.length >
      env.maxFileSize
    ) {
      throw new AppError(
        "Processed image exceeds the maximum size",
        413
      );
    }

    // 12. Replace original buffer with sanitized data.
    req.file.buffer = sanitizedImage.data;

    req.file.size = sanitizedImage.data.length;

    req.file.mimetype = "image/jpeg";

    req.file.detectedMimeType = "image/jpeg";

    req.file.originalname =
      req.file.originalname.replace(
        /\.[^.]+$/,
        ""
      ) + ".jpg";

    // 13. Store sanitized image information.
    req.file.imageMetadata = {
      width: sanitizedImage.info.width,
      height: sanitizedImage.info.height,
      format: sanitizedImage.info.format,
      originalMimeType: detectedType.mime,
    };

    return next();

  } catch (error) {
    return next(error);
  }
}

export default upload;
