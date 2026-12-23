
import { Router } from "express";

import healthRoutes from "./health.routes.js";
import uploadRoutes from "./upload.routes.js";
import generationRoutes from "./generation.routes.js";

const router = Router();

router.use("/health", healthRoutes);

router.use("/uploads", uploadRoutes);

router.use("/generations", generationRoutes);

export default router;
