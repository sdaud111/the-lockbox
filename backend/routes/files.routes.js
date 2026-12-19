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
  listSharedWithMe,
  previewFile,
  uploadFile,
  verifyFile,
} from "../controllers/files.controller.js";
import {
  createOrUpdateShare,
  listFileShares,
} from "../controllers/shares.controller.js";
import {
  createFileLink,
  listFileLinks,
} from "../controllers/links.controller.js";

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
router.get("/shared-with-me", authenticate, listSharedWithMe);
router.get("/:id", authenticate, validateFileId, getFileById);
router.get("/:id/download", authenticate, validateFileId, downloadFile);
router.get("/:id/preview", authenticate, validateFileId, previewFile);
router.get("/:id/shares", authenticate, validateFileId, listFileShares);
router.post("/:id/shares", authenticate, validateFileId, createOrUpdateShare);
router.get("/:id/links", authenticate, validateFileId, listFileLinks);
router.post("/:id/links", authenticate, validateFileId, createFileLink);
router.post("/:id/verify", authenticate, validateFileId, verifyFile);
router.delete("/:id", authenticate, validateFileId, deleteFile);

export default router;
