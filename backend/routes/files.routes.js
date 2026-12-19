import { Router } from "express";
import { authenticate } from "../middleware/authMiddleware.js";
import { createUploadLimiter } from "../middleware/rateLimit.js";
import { uploadSingleFile } from "../middleware/upload.js";
import { validateUuidParam } from "../middleware/validateParams.js";
import {
  deleteFile,
  downloadFile,
  getFileById,
  listFiles,
  uploadFile,
  verifyFile,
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
router.get("/:id/download", authenticate, validateFileId, downloadFile);
router.post("/:id/verify", authenticate, validateFileId, verifyFile);
router.delete("/:id", authenticate, validateFileId, deleteFile);

export default router;
