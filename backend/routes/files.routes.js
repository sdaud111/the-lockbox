import { Router } from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import { createUploadLimiter } from "../middleware/rateLimit.js";
import { uploadSingleFile } from "../middleware/upload.js";
import { validateUuidParam } from "../middleware/validateParams.js";
import {
  getFileById,
  listFiles,
  uploadFile,
} from "../controllers/files.controller.js";

const router = Router();

const validateFileId = validateUuidParam("id", "Invalid file ID");

router.post(
  "/",
  authenticate,
  createUploadLimiter(),
  uploadSingleFile,
  uploadFile,
);
router.get("/", authenticate, listFiles);
router.get("/:id", authenticate, validateFileId, getFileById);

export default router;
