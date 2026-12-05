import { Router } from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import { createUploadLimiter } from "../middleware/rateLimit.js";
import { uploadSingleFile } from "../middleware/upload.js";
import { uploadFile } from "../controllers/files.controller.js";

const router = Router();

router.post(
  "/",
  authenticate,
  createUploadLimiter(),
  uploadSingleFile,
  uploadFile,
);

export default router;
