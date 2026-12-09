
import { Router } from "express";

import upload, {
  validateImage,
} from "../middleware/upload.middleware.js";

import { uploadLimiter } from "../middleware/rateLimit.middleware.js";

import devOnly from "../middleware/devOnly.middleware.js";

import { uploadTestImage } from "../controllers/upload.controller.js";

const router = Router();

router.post(
  "/test",
  devOnly,
  uploadLimiter,
  upload.single("image"),
  validateImage,
  uploadTestImage
);

export default router;
