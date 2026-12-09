
import multer from "multer";
import { fileTypeFromBuffer } from "file-type";

import env from "../config/env.js";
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

export async function validateImage(req, res, next) {
  if (!req.file || !req.file.size) {
    throw new AppError("An image is required", 400);
  }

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

  if (detectedType.mime !== req.file.mimetype) {
    throw new AppError(
      "Image content does not match its declared type",
      415
    );
  }

  req.file.detectedMimeType = detectedType.mime;

  next();
}

export default upload;
