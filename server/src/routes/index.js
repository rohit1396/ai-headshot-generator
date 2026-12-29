
import { Router } from "express";
import authRoutes from "./auth.routes.js";

import healthRoutes from "./health.routes.js";
import uploadRoutes from "./upload.routes.js";
import generationRoutes from "./generation.routes.js";

const router = Router();

router.use("/health", healthRoutes);

router.use("/uploads", uploadRoutes);

router.use("/generations", generationRoutes);

router.use("/auth", authRoutes);

export default router;
